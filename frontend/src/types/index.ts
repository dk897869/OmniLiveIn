export type UserRole = 'user' | 'support' | 'moderator' | 'admin';
export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';
export type ChatMode = 'text' | 'video';
export type MatchPreference = 'random' | 'only_girls' | 'only_boys';
export type PlanSlug = 'free' | 'weekly' | 'monthly' | 'quarterly';

export interface UserProfile {
  id: string;
  fullName: string;
  username: string;
  email: string;
  avatarUrl: string;
  bio: string;
  dateOfBirth: string | null;
  ageConfirmed: boolean;
  guidelinesAccepted: boolean;
  gender: Gender;
  country: string;
  language: string;
  preferredMode: ChatMode;
  preferredGender: MatchPreference;
  role: UserRole;
  status: 'active' | 'suspended' | 'banned' | 'deleted';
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
  referralCount?: number;
  referralPassCount?: number;
  createdAt: string;
}

export interface Entitlements {
  isPremium: boolean;
  planSlug: PlanSlug;
  planName: string;
  subscription: {
    id: string;
    planSlug: PlanSlug;
    planName: string;
    status: string;
    startDate: string;
    endDate: string;
    autoRenew: boolean;
  } | null;
  trial: {
    used: number;
    limit: number;
    remaining: number;
    exhausted: boolean;
    message: string;
  };
  canUseGenderFilter: boolean;
}

export interface PlanItem {
  id: string;
  slug: PlanSlug;
  name: string;
  description: string;
  priceInr: number;
  amountPaise: number;
  currency: 'INR';
  durationType: 'unlimited' | 'days' | 'calendar_months';
  durationValue: number;
  durationLabel: string;
  recommended: boolean;
  features: string[];
  allowsGenderFilter: boolean;
}

export interface ChatMessage {
  clientMessageId: string;
  content: string;
  sender: 'me' | 'stranger' | 'system';
  timestamp: string;
  delivered?: boolean;
}

export interface ActiveMatchState {
  sessionId: string;
  mode: ChatMode;
  preference: MatchPreference;
  partner: {
    alias: string;
    country: string;
    language: string;
    isOnline: boolean;
  };
  isInitiator: boolean;
  passTimeLimitSeconds?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    pages?: number;
  };
}
