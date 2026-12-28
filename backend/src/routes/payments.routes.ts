import { Router } from 'express';
import { Payment } from '../models/Payment.js';
import { authenticate } from '../middlewares/auth.js';
import { paymentLimiter } from '../middlewares/rateLimiter.js';
import { validate } from '../middlewares/validate.js';
import { createOrderSchema, verifyPaymentSchema } from '../validators/payment.validator.js';
import {
  createPaymentOrder,
  processRazorpayWebhook,
  verifyCheckoutPayment,
} from '../services/payment.service.js';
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
        invoiceNumber: p.invoiceNumber,
        planSlug: p.planSlug,
        planName: p.planName,
        amountInr: p.amountPaise / 100,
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
      invoiceNumber: payment.invoiceNumber,
      planName: payment.planName,
      planSlug: payment.planSlug,
      amountInr: payment.amountPaise / 100,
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
