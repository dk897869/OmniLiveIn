import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { PlanSlug } from '../config/plans.js';

export type SubscriptionStatus = 'active' | 'expired' | 'cancelled' | 'pending';

export interface ISubscription extends Document {
  userId: Types.ObjectId;
  planId: Types.ObjectId;
  planSlug: PlanSlug;
  planName: string;
  paymentId?: Types.ObjectId;
  status: SubscriptionStatus;
  amountPaise: number;
  currency: 'INR';
  startDate: Date;
  endDate: Date;
  autoRenew: boolean;
  cancelledAt?: Date;
  expiredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: Schema.Types.ObjectId, ref: 'SubscriptionPlan', required: true },
    planSlug: {
      type: String,
      enum: ['free', 'weekly', 'monthly', 'quarterly'],
      required: true,
    },
    planName: { type: String, required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', unique: true, sparse: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'cancelled', 'pending'],
      default: 'active',
      index: true,
    },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true, index: true },
    autoRenew: { type: Boolean, default: false },
    cancelledAt: { type: Date },
    expiredAt: { type: Date },
  },
  { timestamps: true }
);

subscriptionSchema.index({ userId: 1, status: 1, endDate: -1 });

export const Subscription = mongoose.model<ISubscription>('Subscription', subscriptionSchema);
