import type { UserRole } from '../utils/jwt.js';

export type ChatMode = 'text' | 'video';
export type MatchPreference = 'random' | 'only_girls' | 'only_boys';
export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';

export interface SocketUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  gender: Gender;
  country: string;
  language: string;
  avatarUrl?: string;
}

export interface MatchJoinPayload {
  mode: ChatMode;
  preference: MatchPreference;
  language?: string;
  country?: string;
}

export interface MatchFoundPayload {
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
  trial?: {
    used: number;
    limit: number;
    remaining: number;
    deducted: boolean;
  };
}

export interface ChatMessagePayload {
  sessionId: string;
  clientMessageId: string;
  content: string;
}

export interface WebRtcSignalPayload {
  sessionId: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}
