import mongoose, { Schema, type Document } from 'mongoose';
import type { UserRole } from '../utils/jwt.js';

export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';
export type AccountStatus = 'active' | 'suspended' | 'banned' | 'deleted';

export interface IUser extends Document {
  fullName: string;
  username: string;
  email: string;
  passwordHash?: string;
  googleId?: string;
  avatarUrl?: string;
  bio?: string;
  dateOfBirth?: Date;
  ageConfirmed: boolean;
  ageConfirmedAt?: Date;
  guidelinesAccepted: boolean;
  guidelinesAcceptedAt?: Date;
  gender: Gender;
  country: string;
  language: string;
  preferredMode: 'text' | 'video';
  preferredGender: 'random' | 'only_girls' | 'only_boys';
  role: UserRole;
  status: AccountStatus;
  suspendedUntil?: Date;
  suspensionReason?: string;
  isEmailVerified: boolean;
  isProfileComplete: boolean;
  notificationsEnabled: boolean;
  privacySettings: {
    showCountry: boolean;
    allowVideoRequests: boolean;
    saveSessionMetadata: boolean;
  };
  stats: {
    totalChats: number;
    totalVideoCalls: number;
    totalSeconds: number;
  };
  referralCode?: string;
  referredBy?: mongoose.Types.ObjectId;
  referralCount: number;
  referralMilestone3Claimed: boolean;
  freeGenderPasses: Array<{
    passId: string;
    preference: 'only_girls' | 'only_boys' | 'any';
    durationSeconds: number;
    source: 'referral_1' | 'referral_3';
    used: boolean;
    sessionId?: string;
    usedAt?: Date;
    createdAt: Date;
  }>;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, select: false },
    googleId: { type: String, sparse: true, unique: true },
    avatarUrl: { type: String, default: '' },
    bio: { type: String, default: '', maxlength: 240 },
    dateOfBirth: { type: Date },
    ageConfirmed: { type: Boolean, default: false },
    ageConfirmedAt: { type: Date },
    guidelinesAccepted: { type: Boolean, default: false },
    guidelinesAcceptedAt: { type: Date },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer_not_to_say'],
      default: 'prefer_not_to_say',
    },
    country: { type: String, default: 'IN', maxlength: 60 },
    language: { type: String, default: 'en', maxlength: 20 },
    preferredMode: { type: String, enum: ['text', 'video'], default: 'text' },
    preferredGender: {
      type: String,
      enum: ['random', 'only_girls', 'only_boys'],
      default: 'random',
    },
    role: {
      type: String,
      enum: ['user', 'support', 'moderator', 'admin'],
      default: 'user',
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'banned', 'deleted'],
      default: 'active',
      index: true,
    },
    suspendedUntil: { type: Date },
    suspensionReason: { type: String, maxlength: 400 },
    isEmailVerified: { type: Boolean, default: false },
    isProfileComplete: { type: Boolean, default: false },
    notificationsEnabled: { type: Boolean, default: true },
    privacySettings: {
      showCountry: { type: Boolean, default: true },
      allowVideoRequests: { type: Boolean, default: true },
      saveSessionMetadata: { type: Boolean, default: true },
    },
    stats: {
      totalChats: { type: Number, default: 0 },
      totalVideoCalls: { type: Number, default: 0 },
      totalSeconds: { type: Number, default: 0 },
    },
    referralCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    referredBy: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    referralCount: { type: Number, default: 0, min: 0 },
    referralMilestone3Claimed: { type: Boolean, default: false },
    freeGenderPasses: [
      {
        passId: { type: String, required: true },
        preference: { type: String, enum: ['only_girls', 'only_boys', 'any'], required: true },
        durationSeconds: { type: Number, required: true, min: 1 },
        source: { type: String, enum: ['referral_1', 'referral_3'], required: true },
        used: { type: Boolean, default: false },
        sessionId: { type: String },
        usedAt: { type: Date },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

userSchema.index({ createdAt: -1 });
userSchema.index({ status: 1, role: 1 });
userSchema.index({ fullName: 'text', username: 'text', email: 'text' });

export const User = mongoose.model<IUser>('User', userSchema);
