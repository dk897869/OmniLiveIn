import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IUserSession extends Document {
  userId: Types.ObjectId;
  socketId: string;
  deviceInfo?: string;
  ipAddress?: string;
  isActive: boolean;
  connectedAt: Date;
  lastHeartbeatAt: Date;
  disconnectedAt?: Date;
}

const userSessionSchema = new Schema<IUserSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    socketId: { type: String, required: true, index: true },
    deviceInfo: { type: String, maxlength: 200 },
    ipAddress: { type: String, maxlength: 64 },
    isActive: { type: Boolean, default: true, index: true },
    connectedAt: { type: Date, default: Date.now },
    lastHeartbeatAt: { type: Date, default: Date.now },
    disconnectedAt: { type: Date },
  },
  { timestamps: true }
);

userSessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const UserSession = mongoose.model<IUserSession>('UserSession', userSessionSchema);
