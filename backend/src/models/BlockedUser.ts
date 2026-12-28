import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IBlockedUser extends Document {
  blockerId: Types.ObjectId;
  blockedUserId: Types.ObjectId;
  reason?: string;
  createdAt: Date;
}

const blockedUserSchema = new Schema<IBlockedUser>(
  {
    blockerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    blockedUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: { type: String, maxlength: 250 },
  },
  { timestamps: true }
);

blockedUserSchema.index({ blockerId: 1, blockedUserId: 1 }, { unique: true });

export const BlockedUser = mongoose.model<IBlockedUser>('BlockedUser', blockedUserSchema);
