import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type CoinTransactionType =
  | 'welcome_bonus'
  | 'referral_bonus'
  | 'referral_milestone'
  | 'daily_checkin'
  | 'task_reward'
  | 'spend_gender_filter'
  | 'spend_subscription'
  | 'admin_adjustment';

export interface ICoinTransaction extends Document {
  userId: Types.ObjectId;
  type: CoinTransactionType;
  amount: number; // Positive for credit, negative for debit
  balanceAfter: number;
  description: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const coinTransactionSchema = new Schema<ICoinTransaction>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'welcome_bonus',
        'referral_bonus',
        'referral_milestone',
        'daily_checkin',
        'task_reward',
        'spend_gender_filter',
        'spend_subscription',
        'admin_adjustment',
      ],
      required: true,
    },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, required: true, min: 0 },
    description: { type: String, required: true, maxlength: 200 },
    idempotencyKey: { type: String, required: true, unique: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

coinTransactionSchema.index({ userId: 1, createdAt: -1 });

export const CoinTransaction = mongoose.model<ICoinTransaction>(
  'CoinTransaction',
  coinTransactionSchema
);
