import mongoose, { Schema, type Document } from 'mongoose';

export interface IAppSettings extends Document {
  key: string;
  freeGenderFilterMatches: number;
  maintenanceMode: boolean;
  storeMessagesForModeration: boolean;
  messageRetentionDays: number;
  maxMessageLength: number;
  matchmakingTimeoutSeconds: number;
  reconnectGraceSeconds: number;
  allowVideoCalls: boolean;
  updatedAt: Date;
}

const appSettingsSchema = new Schema<IAppSettings>(
  {
    key: { type: String, default: 'global', unique: true },
    freeGenderFilterMatches: { type: Number, default: 2, min: 0, max: 20 },
    maintenanceMode: { type: Boolean, default: false },
    storeMessagesForModeration: { type: Boolean, default: false },
    messageRetentionDays: { type: Number, default: 7, min: 1, max: 90 },
    maxMessageLength: { type: Number, default: 800, min: 100, max: 2000 },
    matchmakingTimeoutSeconds: { type: Number, default: 45, min: 10, max: 180 },
    reconnectGraceSeconds: { type: Number, default: 20, min: 5, max: 60 },
    allowVideoCalls: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const AppSettings = mongoose.model<IAppSettings>('AppSettings', appSettingsSchema);
