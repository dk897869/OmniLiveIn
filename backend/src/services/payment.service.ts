import crypto from 'crypto';
import { env, hasRazorpay } from '../config/env.js';
import { getRazorpayClient } from '../config/razorpay.js';
import { Payment } from '../models/Payment.js';
import { PaymentWebhookEvent } from '../models/PaymentWebhookEvent.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { hmacSha256Hex, timingSafeEqualHex } from '../utils/crypto.js';
import { activateSubscriptionForPayment } from './subscription.service.js';
import { sendPaymentConfirmationEmail } from './email.service.js';
import { createNotification } from './notification.service.js';

function generateInvoiceNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `OLI-${datePart}-${rand}`;
}

function generateOrderId(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${datePart}-${rand}`;
}

export async function createPaymentOrder(params: {
  userId: string;
  planSlug: 'weekly' | 'monthly' | 'quarterly';
  idempotencyKey?: string;
}) {
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    throw new AppError(
      'Razorpay test credentials are not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.',
      503,
      'RAZORPAY_NOT_CONFIGURED'
    );
  }

  if (params.idempotencyKey) {
    const existing = await Payment.findOne({
      userId: params.userId,
      idempotencyKey: params.idempotencyKey,
    }).lean();
    if (existing) {
      return {
        paymentId: existing._id.toString(),
        orderId: existing.orderId || existing.invoiceNumber,
        razorpayOrderId: existing.razorpayOrderId,
        amountPaise: existing.amountPaise,
        amountInr: existing.amountPaise / 100,
        currency: existing.currency,
        keyId: env.RAZORPAY_KEY_ID,
        planSlug: existing.planSlug,
        planName: existing.planName,
        invoiceNumber: existing.invoiceNumber,
      };
    }
  }

  // Always retrieve authoritative plan price from backend DB
  const plan = await SubscriptionPlan.findOne({
    slug: params.planSlug,
    isActive: true,
    allowsGenderFilter: true,
  });

  if (!plan || plan.amountPaise < 100) {
    throw new AppError('Selected subscription plan is not available', 404, 'PLAN_NOT_FOUND');
  }

  const orderId = generateOrderId();
  const invoiceNumber = generateInvoiceNumber();
  const order = await razorpay.orders.create({
    amount: plan.amountPaise,
    currency: 'INR',
    receipt: orderId,
    notes: {
      userId: params.userId,
      planSlug: plan.slug,
      orderId,
      invoiceNumber,
    },
  });

  const payment = await Payment.create({
    userId: params.userId,
    planId: plan._id,
    planSlug: plan.slug,
    planName: plan.name,
    orderId,
    invoiceNumber,
    razorpayOrderId: order.id,
    amountPaise: plan.amountPaise,
    currency: 'INR',
    status: 'created',
    idempotencyKey: params.idempotencyKey,
  });

  return {
    paymentId: payment._id.toString(),
    orderId,
    razorpayOrderId: order.id,
    amountPaise: plan.amountPaise,
    amountInr: plan.priceInr,
    currency: 'INR',
    keyId: env.RAZORPAY_KEY_ID,
    planSlug: plan.slug,
    planName: plan.name,
    invoiceNumber,
  };
}

export async function finalizeCapturedPayment(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  method?: string;
  expectedAmountPaise?: number;
}) {
  const existing = await Payment.findOne({ razorpayOrderId: params.razorpayOrderId });
  if (!existing) {
    throw new AppError('Payment order not found', 404, 'PAYMENT_NOT_FOUND');
  }

  if (
    params.expectedAmountPaise !== undefined &&
    params.expectedAmountPaise !== existing.amountPaise
  ) {
    throw new AppError('Payment amount mismatch', 400, 'AMOUNT_MISMATCH');
  }

  // Atomic transition to captured (or idempotent read if already captured)
  const updated = await Payment.findOneAndUpdate(
    {
      _id: existing._id,
      status: { $ne: 'captured' },
    },
    {
      $set: {
        status: 'captured',
        razorpayPaymentId: params.razorpayPaymentId,
        ...(params.razorpaySignature ? { razorpaySignature: params.razorpaySignature } : {}),
        ...(params.method ? { method: params.method } : {}),
        verifiedAt: new Date(),
      },
    },
    { new: true }
  );

  const payment = updated ?? (await Payment.findById(existing._id));
  if (!payment) {
    throw new AppError('Payment record vanished', 500, 'INTERNAL_ERROR');
  }

  // Activate subscription exactly once (protected by unique paymentId index)
  const subscription = await activateSubscriptionForPayment({
    userId: payment.userId,
    planId: payment.planId,
    paymentId: payment._id,
    amountPaise: payment.amountPaise,
  });

  if (!payment.subscriptionActivated) {
    payment.subscriptionActivated = true;
    await payment.save();

    const user = await User.findById(payment.userId).select('email fullName').lean();
    if (user) {
      await sendPaymentConfirmationEmail(
        user.email,
        user.fullName,
        payment.planName,
        payment.amountPaise / 100,
        payment.invoiceNumber,
        subscription.endDate
      );
    }
  }

  return { payment, subscription };
}

export async function verifyCheckoutPayment(params: {
  userId: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}) {
  if (!hasRazorpay) {
    throw new AppError('Razorpay is not configured', 503, 'RAZORPAY_NOT_CONFIGURED');
  }

  const payment = await Payment.findOne({
    razorpayOrderId: params.razorpay_order_id,
    userId: params.userId,
  });

  if (!payment) {
    throw new AppError('Payment order not found for this account', 404, 'PAYMENT_NOT_FOUND');
  }

  // Constant-time HMAC-SHA256 verification of Razorpay checkout signature
  const expected = hmacSha256Hex(
    env.RAZORPAY_KEY_SECRET,
    `${params.razorpay_order_id}|${params.razorpay_payment_id}`
  );
  if (!timingSafeEqualHex(expected, params.razorpay_signature)) {
    throw new AppError('Invalid payment signature', 400, 'INVALID_SIGNATURE');
  }

  // Double-check live captured status with Razorpay API when possible
  const razorpay = getRazorpayClient();
  let method: string | undefined;
  let capturedAmountPaise = payment.amountPaise;

  if (razorpay) {
    const fetched = await razorpay.payments.fetch(params.razorpay_payment_id);
    if (fetched.order_id !== params.razorpay_order_id) {
      throw new AppError('Payment order ID mismatch', 400, 'ORDER_MISMATCH');
    }
    capturedAmountPaise = Number(fetched.amount);
    if (capturedAmountPaise !== payment.amountPaise || fetched.currency !== 'INR') {
      throw new AppError('Payment amount or currency mismatch', 400, 'AMOUNT_MISMATCH');
    }
    if (fetched.status !== 'captured' && fetched.status !== 'authorized') {
      await Payment.findByIdAndUpdate(payment._id, {
        $set: {
          status: fetched.status === 'failed' ? 'failed' : 'pending',
          razorpayPaymentId: params.razorpay_payment_id,
          failureReason: fetched.error_description ?? undefined,
        },
      });
      throw new AppError(
        `Payment status is ${fetched.status}. Subscription not activated yet.`,
        402,
        'PAYMENT_NOT_CAPTURED'
      );
    }
    if (fetched.status === 'authorized') {
      // Mark pending until captured via webhook/auto-capture
      await Payment.findByIdAndUpdate(payment._id, {
        $set: {
          status: 'pending',
          razorpayPaymentId: params.razorpay_payment_id,
          razorpaySignature: params.razorpay_signature,
        },
      });
      return {
        status: 'pending' as const,
        paymentId: payment._id.toString(),
        invoiceNumber: payment.invoiceNumber,
      };
    }
    method = fetched.method;
  }

  const result = await finalizeCapturedPayment({
    razorpayOrderId: params.razorpay_order_id,
    razorpayPaymentId: params.razorpay_payment_id,
    razorpaySignature: params.razorpay_signature,
    method,
    expectedAmountPaise: capturedAmountPaise,
  });

  return {
    status: 'captured' as const,
    payment: {
      id: result.payment._id.toString(),
      invoiceNumber: result.payment.invoiceNumber,
      planName: result.payment.planName,
      amountInr: result.payment.amountPaise / 100,
      status: result.payment.status,
      method: result.payment.method,
      verifiedAt: result.payment.verifiedAt,
    },
    subscription: {
      id: result.subscription._id.toString(),
      planSlug: result.subscription.planSlug,
      planName: result.subscription.planName,
      status: result.subscription.status,
      startDate: result.subscription.startDate,
      endDate: result.subscription.endDate,
    },
  };
}

export async function processRazorpayWebhook(params: {
  rawBody: Buffer;
  signature: string;
  eventId?: string;
}) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new AppError('Webhook secret is not configured', 503, 'WEBHOOK_NOT_CONFIGURED');
  }

  const expectedSignature = hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, params.rawBody);
  if (!timingSafeEqualHex(expectedSignature, params.signature)) {
    throw new AppError('Invalid webhook signature', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }

  const payload = JSON.parse(params.rawBody.toString('utf8')) as {
    event: string;
    account_id?: string;
    created_at?: number;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          currency?: string;
          status?: string;
          method?: string;
          error_description?: string;
        };
      };
      refund?: {
        entity?: {
          payment_id?: string;
          status?: string;
        };
      };
    };
  };

  const entity = payload.payload?.payment?.entity;
  const eventId =
    params.eventId ||
    `${payload.event}:${entity?.id ?? payload.payload?.refund?.entity?.payment_id ?? 'na'}:${payload.created_at ?? 0}`;

  // Strict idempotency guard: duplicate webhook eventId returns immediately
  let webhookDoc;
  try {
    webhookDoc = await PaymentWebhookEvent.create({
      eventId,
      eventType: payload.event,
      razorpayOrderId: entity?.order_id,
      razorpayPaymentId: entity?.id,
      payload: payload as unknown as Record<string, unknown>,
      status: 'received',
    });
  } catch (err) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      return { duplicate: true, eventId, status: 'ignored' };
    }
    throw err;
  }

  try {
    if (payload.event === 'payment.captured' || payload.event === 'order.paid') {
      if (entity?.order_id && entity?.id) {
        await finalizeCapturedPayment({
          razorpayOrderId: entity.order_id,
          razorpayPaymentId: entity.id,
          method: entity.method,
          expectedAmountPaise: entity.amount,
        });
      }
      webhookDoc.status = 'processed';
    } else if (payload.event === 'payment.failed') {
      if (entity?.order_id) {
        const failedPayment = await Payment.findOneAndUpdate(
          { razorpayOrderId: entity.order_id, status: { $ne: 'captured' } },
          {
            $set: {
              status: 'failed',
              razorpayPaymentId: entity.id,
              failureReason: entity.error_description ?? 'Payment failed',
            },
          },
          { new: true }
        );
        if (failedPayment) {
          await createNotification({
            userId: failedPayment.userId,
            title: 'Payment Failed',
            body: `Your payment for ${failedPayment.planName} could not be completed. No charge was activated.`,
            type: 'payment',
            link: '/pricing',
          });
        }
      }
      webhookDoc.status = 'processed';
    } else if (payload.event === 'refund.processed') {
      const refundPaymentId = payload.payload?.refund?.entity?.payment_id;
      if (refundPaymentId) {
        await Payment.findOneAndUpdate(
          { razorpayPaymentId: refundPaymentId },
          { $set: { status: 'refunded', refundStatus: 'processed' } }
        );
      }
      webhookDoc.status = 'processed';
    } else {
      webhookDoc.status = 'ignored';
    }
    webhookDoc.processedAt = new Date();
    await webhookDoc.save();

    return { duplicate: false, eventId, status: webhookDoc.status };
  } catch (err) {
    webhookDoc.status = 'failed';
    webhookDoc.errorMessage = err instanceof Error ? err.message : 'Unknown error';
    await webhookDoc.save();
    throw err;
  }
}
