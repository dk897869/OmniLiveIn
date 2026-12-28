import crypto from 'crypto';
import { BlockedUser } from '../models/BlockedUser.js';
import { ChatSession } from '../models/ChatSession.js';
import { User } from '../models/User.js';
import {
  atomicDeductGenderTrial,
  checkMatchmakingEligibility,
  rollbackGenderTrial,
} from '../services/subscription.service.js';
import { matchmakingStore, type ActiveMatch, type QueueEntry } from './store.js';
import type { Gender, MatchPreference } from '../types/socket.js';

// Serialize in-process pairing checks to eliminate local race conditions
let pairingLock: Promise<void> = Promise.resolve();

async function withPairingLock<T>(fn: () => Promise<T>): Promise<T> {
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const prev = pairingLock;
  pairingLock = prev.then(() => next);
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}

export function preferenceAcceptsGender(pref: MatchPreference, gender: Gender): boolean {
  if (pref === 'random') return true;
  if (pref === 'only_girls') return gender === 'female';
  if (pref === 'only_boys') return gender === 'male';
  return false;
}

export function areEntriesCompatible(a: QueueEntry, b: QueueEntry): boolean {
  if (a.userId === b.userId) return false;
  if (a.mode !== b.mode) return false;
  return (
    preferenceAcceptsGender(a.preference, b.gender) &&
    preferenceAcceptsGender(b.preference, a.gender)
  );
}

async function isBlockedPair(userAId: string, userBId: string): Promise<boolean> {
  const exists = await BlockedUser.exists({
    $or: [
      { blockerId: userAId, blockedUserId: userBId },
      { blockerId: userBId, blockedUserId: userAId },
    ],
  });
  return Boolean(exists);
}

export interface JoinMatchResult {
  status: 'matched' | 'searching' | 'error';
  code?: string;
  message?: string;
  match?: ActiveMatch;
  trialA?: { used: number; limit: number; remaining: number; deducted: boolean; passTimeLimitSeconds?: number };
  trialB?: { used: number; limit: number; remaining: number; deducted: boolean; passTimeLimitSeconds?: number };
  entitlements?: unknown;
}

export async function joinMatchmaking(entry: QueueEntry): Promise<JoinMatchResult> {
  // Prevent duplicate active session
  const existingSession = matchmakingStore.getSessionByUser(entry.userId);
  if (existingSession) {
    return {
      status: 'error',
      code: 'ALREADY_IN_SESSION',
      message: 'You are already in an active chat session.',
    };
  }

  // Enforce backend eligibility (random is ALWAYS free; gender filter checks premium, trial > 0, or referral pass)
  const eligibility = await checkMatchmakingEligibility(entry.userId, entry.preference);
  if (!eligibility.allowed) {
    return {
      status: 'error',
      code: eligibility.reason ?? 'TRIAL_EXHAUSTED',
      message: 'Free trial completed – Upgrade to Premium or refer friends for free video call passes.',
      entitlements: eligibility.status,
    };
  }

  return withPairingLock(async () => {
    await matchmakingStore.pruneStaleQueue();
    await matchmakingStore.dequeue(entry.userId);

    const lastPartnerId = matchmakingStore.getLastPartner(entry.userId);
    const candidates = matchmakingStore
      .listQueue()
      .filter((c) => areEntriesCompatible(entry, c));

    // Score candidates: prefer non-repeat partner, matching language, matching country, oldest waiter
    candidates.sort((a, b) => {
      const aRepeat = a.userId === lastPartnerId || matchmakingStore.getLastPartner(a.userId) === entry.userId ? 1 : 0;
      const bRepeat = b.userId === lastPartnerId || matchmakingStore.getLastPartner(b.userId) === entry.userId ? 1 : 0;
      if (aRepeat !== bRepeat) return aRepeat - bRepeat;

      const aLang = entry.language && a.language === entry.language ? 0 : 1;
      const bLang = entry.language && b.language === entry.language ? 0 : 1;
      if (aLang !== bLang) return aLang - bLang;

      const aCountry = entry.country && a.country === entry.country ? 0 : 1;
      const bCountry = entry.country && b.country === entry.country ? 0 : 1;
      if (aCountry !== bCountry) return aCountry - bCountry;

      return a.joinedAt - b.joinedAt;
    });

    for (const candidate of candidates) {
      if (await isBlockedPair(entry.userId, candidate.userId)) {
        continue;
      }

      const sessionId = `oli_${crypto.randomUUID()}`;
      let trialA: JoinMatchResult['trialA'];
      let trialB: JoinMatchResult['trialB'];
      let reservedA = false;
      let reservedB = false;

      // Atomically deduct gender-filter trial (or referral pass) ONLY at match establishment
      if (entry.preference !== 'random') {
        const resA = await atomicDeductGenderTrial(entry.userId, sessionId, entry.preference);
        if (!resA.success) {
          return {
            status: 'error',
            code: 'TRIAL_EXHAUSTED',
            message: 'Free trial completed – Upgrade to Premium or refer friends for free video call passes.',
          };
        }
        reservedA = resA.deducted;
        trialA = {
          used: resA.used,
          limit: resA.limit,
          remaining: resA.remaining,
          deducted: resA.deducted,
          ...(resA.passTimeLimitSeconds ? { passTimeLimitSeconds: resA.passTimeLimitSeconds } : {}),
        };
      }

      if (candidate.preference !== 'random') {
        const resB = await atomicDeductGenderTrial(
          candidate.userId,
          sessionId,
          candidate.preference
        );
        if (!resB.success) {
          // Candidate lost race on their last trial — roll back A if reserved, remove candidate, keep looking!
          if (reservedA) {
            await rollbackGenderTrial(entry.userId, sessionId);
          }
          await matchmakingStore.dequeue(candidate.userId);
          continue;
        }
        reservedB = resB.deducted;
        trialB = {
          used: resB.used,
          limit: resB.limit,
          remaining: resB.remaining,
          deducted: resB.deducted,
          ...(resB.passTimeLimitSeconds ? { passTimeLimitSeconds: resB.passTimeLimitSeconds } : {}),
        };
      }

      await matchmakingStore.dequeue(candidate.userId);

      const match: ActiveMatch = {
        sessionId,
        mode: entry.mode,
        userA: {
          userId: entry.userId,
          socketId: entry.socketId,
          preference: entry.preference,
          country: entry.country,
          language: entry.language,
          showCountry: entry.showCountry,
          trialDeducted: reservedA,
        },
        userB: {
          userId: candidate.userId,
          socketId: candidate.socketId,
          preference: candidate.preference,
          country: candidate.country,
          language: candidate.language,
          showCountry: candidate.showCountry,
          trialDeducted: reservedB,
        },
        startedAt: Date.now(),
      };

      await matchmakingStore.saveSession(match);

      // Persist session metadata (no private message content)
      await ChatSession.create({
        sessionId,
        mode: entry.mode,
        participants: [
          {
            userId: entry.userId,
            preference: entry.preference,
            country: entry.country,
            trialDeducted: reservedA,
          },
          {
            userId: candidate.userId,
            preference: candidate.preference,
            country: candidate.country,
            trialDeducted: reservedB,
          },
        ],
        participantIds: [entry.userId, candidate.userId],
        status: 'active',
        hadVideoCall: entry.mode === 'video',
        startedAt: new Date(match.startedAt),
      });

      return { status: 'matched', match, trialA, trialB };
    }

    await matchmakingStore.enqueue(entry);
    return { status: 'searching' };
  });
}

export async function endActiveMatch(sessionId: string, reason = 'ended'): Promise<ActiveMatch | undefined> {
  const match = await matchmakingStore.removeSession(sessionId);
  if (!match) return undefined;

  const endedAt = new Date();
  const durationSeconds = Math.max(0, Math.round((endedAt.getTime() - match.startedAt) / 1000));

  await ChatSession.findOneAndUpdate(
    { sessionId },
    {
      $set: {
        status: 'ended',
        endReason: reason,
        endedAt,
        durationSeconds,
      },
    }
  );

  // Update lightweight aggregate stats on both users
  await User.updateMany(
    { _id: { $in: [match.userA.userId, match.userB.userId] } },
    {
      $inc: {
        'stats.totalChats': 1,
        'stats.totalVideoCalls': match.mode === 'video' ? 1 : 0,
        'stats.totalSeconds': durationSeconds,
      },
    }
  );

  return match;
}
