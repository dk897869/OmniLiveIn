import mongoose, { Schema, type Document } from 'mongoose';
import type { PlanSlug } from '../config/plans.js';

export interface ISubscriptionPlan extends Document {
  slug: PlanSlug;
  name: string;
  description: string;
  priceInr: number;
  amountPaise: number;
  currency: 'INR';
  durationType: 'unlimited' | 'days' | 'calendar_months';
  durationValue: number;
  durationLabel: string;
  recommended: boolean;
  features: string[];
  allowsGenderFilter: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    slug: {
      type: String,
      enum: ['free', 'weekly', 'monthly', 'quarterly'],
      required: true,
      unique: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    priceInr: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    durationType: {
      type: String,
      enum: ['unlimited', 'days', 'calendar_months'],
      required: true,
    },
    durationValue: { type: Number, required: true, min: 0 },
    durationLabel: { type: String, required: true },
    recommended: { type: Boolean, default: false },
    features: [{ type: String }],
    allowsGenderFilter: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const SubscriptionPlan = mongoose.model<ISubscriptionPlan>(
  'SubscriptionPlan',
  subscriptionPlanSchema
);
