import { z } from 'zod';

export const createOrderSchema = z.object({
  planSlug: z.enum(['weekly', 'monthly', 'quarterly']),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
});

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(10),
});
