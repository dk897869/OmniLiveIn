import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IChatSessionParticipant {
  userId: Types.ObjectId;
  preference: 'random' | 'only_girls' | 'only_boys';
  country: string;
  trialDeducted: boolean;
}

export interface IChatSession extends Document {
  sessionId: string;
  mode: 'text' | 'video';
  participants: IChatSessionParticipant[];
  participantIds: Types.ObjectId[];
  status: 'active' | 'ended' | 'aborted';
  endReason?: string;
  startedAt: Date;
  endedAt?: Date;
  durationSeconds: number;
  hadVideoCall: boolean;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const chatSessionSchema = new Schema<IChatSession>(
  {
    sessionId: { type: String, required: true, unique: true },
    mode: { type: String, enum: ['text', 'video'], required: true, index: true },
    participants: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        preference: {
          type: String,
          enum: ['random', 'only_girls', 'only_boys'],
          required: true,
        },
        country: { type: String, default: 'IN' },
        trialDeducted: { type: Boolean, default: false },
      },
    ],
    participantIds: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
    status: {
      type: String,
      enum: ['active', 'ended', 'aborted'],
      default: 'active',
      index: true,
    },
    endReason: { type: String, maxlength: 100 },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
    durationSeconds: { type: Number, default: 0, min: 0 },
    hadVideoCall: { type: Boolean, default: false },
    messageCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

chatSessionSchema.index({ participantIds: 1, createdAt: -1 });
chatSessionSchema.index({ createdAt: -1 });

export const ChatSession = mongoose.model<IChatSession>('ChatSession', chatSessionSchema);
