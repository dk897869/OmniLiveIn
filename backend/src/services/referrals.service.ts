import crypto from 'crypto';
import type { Types } from 'mongoose';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotification } from './notification.service.js';

export const REFERRAL_1_PASS_SECONDS = 60; // 1 minute per pass (1 Male + 1 Female)
export const REFERRAL_3_PASS_SECONDS = 300; // 5 minutes bonus pass for 3 referred friends
export const REFERRAL_3_TARGET = 3;

export function generateReferralCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'OMNI';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

export function generateOrderId(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${datePart}-${rand}`;
}

export function generateInvoiceNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `OLI-${datePart}-${rand}`;
}

export async function ensureReferralCode(userId: string | Types.ObjectId): Promise<string> {
  const user = await User.findById(userId).select('referralCode');
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  if (user.referralCode) return user.referralCode;

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateReferralCode();
    try {
      const updated = await User.findOneAndUpdate(
        { _id: userId, referralCode: { $exists: false } },
        { $set: { referralCode: candidate } },
        { new: true }
      ).select('referralCode');
      if (updated?.referralCode) return updated.referralCode;
      const again = await User.findById(userId).select('referralCode');
      if (again?.referralCode) return again.referralCode;
    } catch (err) {
      if ((err as { code?: number })?.code !== 11000) throw err;
    }
  }
  return generateReferralCode();
}

/**
 * Applies a friend's referral code atomically.
 * - Referring 1 friend grants the referrer:
 *   • 1 free Male (only_boys) video call pass (1 minute / 60s)
 *   • 1 free Female (only_girls) video call pass (1 minute / 60s)
 * - Referring 3 friends grants the referrer an extra:
 *   • 1 free 5-minute (300s) gender-filter video call pass (Male or Female)
 */
export async function applyReferralCode(
  newUserId: string | Types.ObjectId,
  rawCode: string
): Promise<{
  applied: boolean;
  grantedPasses: number;
  milestone3Unlocked: boolean;
}> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { applied: false, grantedPasses: 0, milestone3Unlocked: false };

  const referrer = await User.findOne({ referralCode: code, status: { $ne: 'deleted' } });
  if (!referrer) {
    throw new AppError('Invalid referral code', 404, 'INVALID_REFERRAL_CODE');
  }
  if (referrer._id.toString() === newUserId.toString()) {
    throw new AppError('You cannot use your own referral code', 400, 'SELF_REFERRAL');
  }

  // Prevent duplicate referral attribution on the new user
  const linked = await User.findOneAndUpdate(
    { _id: newUserId, referredBy: { $exists: false } },
    { $set: { referredBy: referrer._id } },
    { new: true }
  );
  if (!linked) {
    throw new AppError('Referral code already applied on this account', 409, 'REFERRAL_ALREADY_USED');
  }

  const now = new Date();
  const malePass = {
    passId: `pass_m_${crypto.randomUUID().slice(0, 8)}`,
    preference: 'only_boys' as const,
    durationSeconds: REFERRAL_1_PASS_SECONDS,
    source: 'referral_1' as const,
    used: false,
    createdAt: now,
  };
  const femalePass = {
    passId: `pass_f_${crypto.randomUUID().slice(0, 8)}`,
    preference: 'only_girls' as const,
    durationSeconds: REFERRAL_1_PASS_SECONDS,
    source: 'referral_1' as const,
    used: false,
    createdAt: now,
  };

  const updatedReferrer = await User.findByIdAndUpdate(
    referrer._id,
    {
      $inc: { referralCount: 1 },
      $push: { freeGenderPasses: { $each: [malePass, femalePass] } },
    },
    { new: true }
  ).select('referralCount referralMilestone3Claimed');

  let milestone3Unlocked = false;
  if (
    updatedReferrer &&
    updatedReferrer.referralCount >= REFERRAL_3_TARGET &&
    !updatedReferrer.referralMilestone3Claimed
  ) {
    const claimed = await User.findOneAndUpdate(
      { _id: referrer._id, referralMilestone3Claimed: false },
      {
        $set: { referralMilestone3Claimed: true },
        $push: {
          freeGenderPasses: {
            passId: `pass_5m_${crypto.randomUUID().slice(0, 8)}`,
            preference: 'any',
            durationSeconds: REFERRAL_3_PASS_SECONDS,
            source: 'referral_3',
            used: false,
            createdAt: now,
          },
        },
      },
      { new: true }
    );
    if (claimed) {
      milestone3Unlocked = true;
      await createNotification({
        userId: referrer._id,
        title: '3-Friend Bonus: 5-Minute Free Video Call!',
        body: 'You referred 3 friends! You unlocked a 5-minute free Male or Female video call pass (plus your 1-min passes).',
        type: 'system',
        link: '/referrals',
      }).catch(() => undefined);
    }
  } else {
    await createNotification({
      userId: referrer._id,
      title: 'Referral Reward Unlocked!',
      body: '1 friend joined! You got 1 free Male (1 min) and 1 free Female (1 min) video call pass.',
      type: 'system',
      link: '/referrals',
    }).catch(() => undefined);
  }

  return {
    applied: true,
    grantedPasses: milestone3Unlocked ? 3 : 2,
    milestone3Unlocked,
  };
}

/**
 * Checks if a user has an unused free gender pass matching the requested preference.
 * Prefers exact preference match (1-min pass) before 'any' (5-min bonus pass).
 */
export async function findAvailableReferralPass(
  userId: string | Types.ObjectId,
  preference: 'only_girls' | 'only_boys'
): Promise<{ passId: string; durationSeconds: number; source: string } | null> {
  const user = await User.findById(userId).select('freeGenderPasses').lean();
  if (!user?.freeGenderPasses?.length) return null;

  const exact = user.freeGenderPasses.find(
    (p) => !p.used && p.preference === preference
  );
  if (exact) {
    return {
      passId: exact.passId,
      durationSeconds: exact.durationSeconds,
      source: exact.source,
    };
  }

  const anyPass = user.freeGenderPasses.find((p) => !p.used && p.preference === 'any');
  if (anyPass) {
    return {
      passId: anyPass.passId,
      durationSeconds: anyPass.durationSeconds,
      source: anyPass.source,
    };
  }

  return null;
}

/**
 * Atomically consumes a matching referral video-call pass ONLY when a match is established.
 */
export async function consumeReferralPass(
  userId: string | Types.ObjectId,
  sessionId: string,
  preference: 'only_girls' | 'only_boys'
): Promise<{ consumed: boolean; passId?: string; durationSeconds?: number }> {
  const candidate = await findAvailableReferralPass(userId, preference);
  if (!candidate) return { consumed: false };

  const updated = await User.findOneAndUpdate(
    {
      _id: userId,
      freeGenderPasses: {
        $elemMatch: {
          passId: candidate.passId,
          used: false,
        },
      },
    },
    {
      $set: {
        'freeGenderPasses.$.used': true,
        'freeGenderPasses.$.sessionId': sessionId,
        'freeGenderPasses.$.usedAt': new Date(),
      },
    },
    { new: true }
  );

  if (!updated) return { consumed: false };
  return {
    consumed: true,
    passId: candidate.passId,
    durationSeconds: candidate.durationSeconds,
  };
}

export async function rollbackReferralPass(
  userId: string | Types.ObjectId,
  passId: string
): Promise<void> {
  await User.findOneAndUpdate(
    { _id: userId, 'freeGenderPasses.passId': passId },
    {
      $set: {
        'freeGenderPasses.$.used': false,
      },
      $unset: {
        'freeGenderPasses.$.sessionId': '',
        'freeGenderPasses.$.usedAt': '',
      },
    }
  );
}

export async function getReferralSummary(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const code = await ensureReferralCode(user._id);
  const passes = user.freeGenderPasses ?? [];
  const unused = passes.filter((p) => !p.used);

  return {
    code,
    referralCount: user.referralCount ?? 0,
    milestoneTarget: REFERRAL_3_TARGET,
    milestone3Unlocked: Boolean(user.referralMilestone3Claimed),
    hasUsedReferral: Boolean(user.referredBy),
    available: {
      maleOneMinPasses: unused.filter(
        (p) => p.preference === 'only_boys' && p.durationSeconds === REFERRAL_1_PASS_SECONDS
      ).length,
      femaleOneMinPasses: unused.filter(
        (p) => p.preference === 'only_girls' && p.durationSeconds === REFERRAL_1_PASS_SECONDS
      ).length,
      fiveMinAnyPasses: unused.filter(
        (p) => p.preference === 'any' && p.durationSeconds === REFERRAL_3_PASS_SECONDS
      ).length,
      totalUnused: unused.length,
    },
    passes: passes
      .slice()
      .reverse()
      .map((p) => ({
        passId: p.passId,
        preference: p.preference,
        durationSeconds: p.durationSeconds,
        source: p.source,
        used: p.used,
        usedAt: p.usedAt,
        createdAt: p.createdAt,
      })),
  };
}
