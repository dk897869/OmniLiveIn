import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type ReportReason =
  | 'harassment'
  | 'nudity_inappropriate'
  | 'spam_scam'
  | 'underage_concern'
  | 'hate_speech'
  | 'impersonation'
  | 'other';

export interface IReport extends Document {
  reporterId: Types.ObjectId;
  reportedUserId: Types.ObjectId;
  sessionId?: string;
  reason: ReportReason;
  description?: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  actionTaken?: 'none' | 'warning' | 'suspended' | 'banned';
  reviewedBy?: Types.ObjectId;
  reviewNotes?: string;
  appealText?: string;
  appealStatus?: 'none' | 'pending' | 'accepted' | 'rejected';
  createdAt: Date;
  updatedAt: Date;
}

const reportSchema = new Schema<IReport>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reportedUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sessionId: { type: String, index: true },
    reason: {
      type: String,
      enum: [
        'harassment',
        'nudity_inappropriate',
        'spam_scam',
        'underage_concern',
        'hate_speech',
        'impersonation',
        'other',
      ],
      required: true,
    },
    description: { type: String, maxlength: 1000, default: '' },
    status: {
      type: String,
      enum: ['open', 'reviewing', 'resolved', 'dismissed'],
      default: 'open',
      index: true,
    },
    actionTaken: {
      type: String,
      enum: ['none', 'warning', 'suspended', 'banned'],
      default: 'none',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewNotes: { type: String, maxlength: 1000 },
    appealText: { type: String, maxlength: 1000 },
    appealStatus: {
      type: String,
      enum: ['none', 'pending', 'accepted', 'rejected'],
      default: 'none',
    },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });

export const Report = mongoose.model<IReport>('Report', reportSchema);
