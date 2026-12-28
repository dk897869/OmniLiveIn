import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { PlanSlug } from '../config/plans.js';

export type PaymentStatus = 'created' | 'pending' | 'captured' | 'failed' | 'refunded';

export interface IPayment extends Document {
  userId: Types.ObjectId;
  planId: Types.ObjectId;
  planSlug: PlanSlug;
  planName: string;
  orderId?: string;
  invoiceNumber: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amountPaise: number;
  coinsUsed?: number;
  currency: 'INR';
  status: PaymentStatus;
  method?: string;
  failureReason?: string;
  refundStatus?: 'none' | 'initiated' | 'processed';
  idempotencyKey?: string;
  verifiedAt?: Date;
  subscriptionActivated: boolean;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    planSlug: {
      type: String,
      enum: ['free', 'weekly', 'monthly', 'quarterly'],
      required: true,
    },
    planName: { type: String, required: true },
    orderId: { type: String, unique: true, sparse: true },
    invoiceNumber: { type: String, required: true, unique: true },
    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: { type: String, sparse: true, unique: true },
    razorpaySignature: { type: String },
    amountPaise: { type: Number, required: true, min: 0 },
    coinsUsed: { type: Number, default: 0, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    status: {
      type: String,
      enum: ['created', 'pending', 'captured', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    method: { type: String },
    failureReason: { type: String },
    refundStatus: {
      type: String,
      enum: ['none', 'initiated', 'processed'],
      default: 'none',
    },
    idempotencyKey: { type: String, sparse: true, unique: true },
    verifiedAt: { type: Date },
    subscriptionActivated: { type: Boolean, default: false },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

paymentSchema.index({ createdAt: -1 });
paymentSchema.index({ userId: 1, createdAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
