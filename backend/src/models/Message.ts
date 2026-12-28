import mongoose, { Schema, type Document, type Types } from 'mongoose';

/**
 * Only populated when AppSettings.storeMessagesForModeration is explicitly enabled.
 * Private conversations are ephemeral by default and NOT stored permanently.
 * Auto-expires via TTL index (default 7 days).
 */
export interface IMessage extends Document {
  sessionId: string;
  senderId: Types.ObjectId;
  clientMessageId: string;
  content: string;
  expiresAt: Date;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    sessionId: { type: String, required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    clientMessageId: { type: String, required: true },
    content: { type: String, required: true, maxlength: 1000 },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

messageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
messageSchema.index({ sessionId: 1, clientMessageId: 1 }, { unique: true });

export const Message = mongoose.model<IMessage>('Message', messageSchema);
