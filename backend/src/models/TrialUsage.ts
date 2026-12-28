import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ITrialMatchRecord {
  sessionId: string;
  preference: 'only_girls' | 'only_boys';
  createdAt: Date;
}

export interface ITrialUsage extends Document {
  userId: Types.ObjectId;
  usedCount: number;
  quotaLimit: number;
  matches: ITrialMatchRecord[];
  createdAt: Date;
  updatedAt: Date;
}

const trialUsageSchema = new Schema<ITrialUsage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    usedCount: { type: Number, required: true, default: 0, min: 0 },
    quotaLimit: { type: Number, required: true, default: 2, min: 0 },
    matches: [
      {
        sessionId: { type: String, required: true },
        preference: { type: String, enum: ['only_girls', 'only_boys'], required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const TrialUsage = mongoose.model<ITrialUsage>('TrialUsage', trialUsageSchema);
