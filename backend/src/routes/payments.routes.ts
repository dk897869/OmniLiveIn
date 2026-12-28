import { Router } from 'express';
import { z } from 'zod';
import { Payment } from '../models/Payment.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { authenticate } from '../middlewares/auth.js';
import { paymentLimiter } from '../middlewares/rateLimiter.js';
import { validate } from '../middlewares/validate.js';
import { createOrderSchema, verifyPaymentSchema } from '../validators/payment.validator.js';
import {
  createPaymentOrder,
  processRazorpayWebhook,
  verifyCheckoutPayment,
} from '../services/payment.service.js';
import { generateInvoiceNumber, generateOrderId } from '../services/coins.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { hasRazorpay } from '../config/env.js';

const router = Router();

// Public webhook endpoint (verified via HMAC-SHA256 using raw request body)
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    if (!signature) {
      throw new AppError('Missing Razorpay webhook signature', 400, 'MISSING_SIGNATURE');
    }
    const rawBody = req.rawBody;
    if (!rawBody) {
      throw new AppError('Missing raw webhook payload', 400, 'MISSING_RAW_BODY');
    }
    const eventId = req.headers['x-razorpay-event-id']
      ? String(req.headers['x-razorpay-event-id'])
      : undefined;

    const result = await processRazorpayWebhook({ rawBody, signature, eventId });
    sendSuccess(res, result, 'Webhook processed');
  })
);

router.get('/config', (_req, res) => {
  sendSuccess(res, {
    razorpayConfigured: hasRazorpay,
    currency: 'INR',
    mode: hasRazorpay ? 'razorpay' : 'unconfigured',
  });
});

router.use(authenticate);

router.post(
  '/create-order',
  paymentLimiter,
  validate({ body: createOrderSchema }),
  asyncHandler(async (req, res) => {
    const order = await createPaymentOrder({
      userId: req.user!.id,
      planSlug: req.body.planSlug,
      idempotencyKey: req.body.idempotencyKey,
    });
    sendSuccess(res, order, 'Payment order created', 201);
  })
);

/**
 * Creates a real pending UPI QR or Debit Card order with a unique Order ID (ORD-...)
 * so orders are properly tracked in Order History even before Razorpay keys are enabled.
 * NEVER activates a subscription without server-side payment verification.
 */
router.post(
  '/create-intent',
  paymentLimiter,
  validate({
    body: z.object({
      planSlug: z.enum(['weekly', 'monthly', 'quarterly']),
      method: z.enum(['upi_qr', 'debit_card']),
      utrReference: z.string().trim().max(64).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const plan = await SubscriptionPlan.findOne({
      slug: req.body.planSlug,
      isActive: true,
      allowsGenderFilter: true,
    });
    if (!plan) throw new AppError('Selected subscription plan is not available', 404, 'PLAN_NOT_FOUND');

    const orderId = generateOrderId();
    const invoiceNumber = generateInvoiceNumber();

    const payment = await Payment.create({
      userId: req.user!.id,
      planId: plan._id,
      planSlug: plan.slug,
      planName: plan.name,
      orderId,
      invoiceNumber,
      razorpayOrderId: orderId,
      amountPaise: plan.amountPaise,
      coinsUsed: 0,
      currency: 'INR',
      status: 'pending',
      method: req.body.method,
      metadata: req.body.utrReference ? { utrReference: req.body.utrReference } : undefined,
    });

    sendSuccess(
      res,
      {
        id: payment._id.toString(),
        orderId,
        invoiceNumber,
        planSlug: plan.slug,
        planName: plan.name,
        amountInr: plan.priceInr,
        amountPaise: plan.amountPaise,
        currency: 'INR',
        method: req.body.method,
        status: 'pending',
        razorpayConfigured: hasRazorpay,
        upiUri: `upi://pay?pa=omnilivein@upi&pn=OmniLiveIn&am=${plan.priceInr}&cu=INR&tr=${orderId}&tn=${encodeURIComponent(`${plan.name} ${orderId}`)}`,
      },
      'Order created and awaiting payment verification',
      201
    );
  })
);

router.post(
  '/mark-failed',
  validate({
    body: z.object({
      orderId: z.string().min(4),
      reason: z.string().trim().max(250).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const updated = await Payment.findOneAndUpdate(
      {
        userId: req.user!.id,
        status: { $ne: 'captured' },
        $or: [{ orderId: req.body.orderId }, { razorpayOrderId: req.body.orderId }],
      },
      {
        $set: {
          status: 'failed',
          failureReason: req.body.reason || 'Payment cancelled or declined by user',
        },
      },
      { new: true }
    );
    if (!updated) throw new AppError('Order not found', 404, 'NOT_FOUND');
    sendSuccess(
      res,
      {
        id: updated._id.toString(),
        orderId: updated.orderId || updated.razorpayOrderId,
        status: updated.status,
        failureReason: updated.failureReason,
      },
      'Order marked as failed'
    );
  })
);

router.post(
  '/verify',
  paymentLimiter,
  validate({ body: verifyPaymentSchema }),
  asyncHandler(async (req, res) => {
    const result = await verifyCheckoutPayment({
      userId: req.user!.id,
      ...req.body,
    });
    sendSuccess(
      res,
      result,
      result.status === 'pending'
        ? 'Payment authorized and awaiting capture'
        : 'Payment verified and subscription activated'
    );
  })
);

router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const payments = await Payment.find({ userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    sendSuccess(
      res,
      payments.map((p) => ({
        id: p._id.toString(),
        orderId: p.orderId || p.razorpayOrderId,
        invoiceNumber: p.invoiceNumber,
        planSlug: p.planSlug,
        planName: p.planName,
        amountInr: p.amountPaise / 100,
        coinsUsed: p.coinsUsed ?? 0,
        currency: p.currency,
        status: p.status,
        method: p.method || '—',
        refundStatus: p.refundStatus || 'none',
        razorpayOrderId: p.razorpayOrderId,
        razorpayPaymentId: p.razorpayPaymentId || '',
        failureReason: p.failureReason || '',
        verifiedAt: p.verifiedAt,
        createdAt: p.createdAt,
      }))
    );
  })
);

router.get(
  '/:paymentId/invoice',
  asyncHandler(async (req, res) => {
    const payment = await Payment.findOne({
      _id: req.params.paymentId,
      userId: req.user!.id,
    }).lean();
    if (!payment) {
      throw new AppError('Invoice not found', 404, 'NOT_FOUND');
    }
    sendSuccess(res, {
      id: payment._id.toString(),
      orderId: payment.orderId || payment.razorpayOrderId,
      invoiceNumber: payment.invoiceNumber,
      planName: payment.planName,
      planSlug: payment.planSlug,
      amountInr: payment.amountPaise / 100,
      coinsUsed: payment.coinsUsed ?? 0,
      currency: payment.currency,
      status: payment.status,
      method: payment.method || 'Razorpay',
      razorpayOrderId: payment.razorpayOrderId,
      razorpayPaymentId: payment.razorpayPaymentId || '—',
      createdAt: payment.createdAt,
      verifiedAt: payment.verifiedAt,
      autoRenew: false,
      merchant: {
        name: 'OmniLiveIn',
        supportEmail: 'support@omnilivein.local',
      },
    });
  })
);

export default router;
