import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IRefreshToken extends Document {
  userId: Types.ObjectId;
  tokenHash: string;
  familyId: string;
  rememberMe: boolean;
  userAgent?: string;
  ipAddress?: string;
  isRevoked: boolean;
  replacedByHash?: string;
  expiresAt: Date;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    familyId: { type: String, required: true, index: true },
    rememberMe: { type: Boolean, default: true },
    userAgent: { type: String, maxlength: 256 },
    ipAddress: { type: String, maxlength: 64 },
    isRevoked: { type: Boolean, default: false },
    replacedByHash: { type: String },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model<IRefreshToken>('RefreshToken', refreshTokenSchema);
