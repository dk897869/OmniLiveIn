import mongoose, { type Types } from 'mongoose';
import { AppSettings } from '../models/AppSettings.js';
import { Subscription, type ISubscription } from '../models/Subscription.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { TrialUsage } from '../models/TrialUsage.js';
import { computeSubscriptionEndDate } from '../config/plans.js';
import { emitSubscriptionUpdated, createNotification } from './notification.service.js';
import {
  consumeReferralPass,
  findAvailableReferralPass,
} from './referrals.service.js';

export async function getConfiguredTrialQuota(): Promise<number> {
  const settings = await AppSettings.findOne({ key: 'global' })
    .select('freeGenderFilterMatches')
    .lean();
  return settings?.freeGenderFilterMatches ?? 2;
}

export async function getActiveSubscription(userId: string | Types.ObjectId): Promise<ISubscription | null> {
  const now = new Date();
  // Expire any stale active subscription for this user first
  await Subscription.updateMany(
    { userId, status: 'active', endDate: { $lte: now } },
    { $set: { status: 'expired', expiredAt: now } }
  );

  return Subscription.findOne({
    userId,
    status: 'active',
    endDate: { $gt: now },
  }).sort({ endDate: -1 });
}

export async function getOrCreateTrialUsage(userId: string | Types.ObjectId) {
  const quotaLimit = await getConfiguredTrialQuota();
  const doc = await TrialUsage.findOneAndUpdate(
    { userId },
    {
      $setOnInsert: {
        userId,
        usedCount: 0,
        quotaLimit,
        matches: [],
      },
    },
    { upsert: true, new: true }
  );
  // Keep quotaLimit aligned with live admin configuration if not lowered below usedCount
  if (doc.quotaLimit !== quotaLimit) {
    doc.quotaLimit = quotaLimit;
    await doc.save();
  }
  return doc;
}

export async function getTrialStatus(userId: string | Types.ObjectId) {
  const [activeSub, trial] = await Promise.all([
    getActiveSubscription(userId),
    getOrCreateTrialUsage(userId),
  ]);
  const used = trial.usedCount;
  const limit = trial.quotaLimit;
  const remaining = Math.max(0, limit - used);
  const isPremium = Boolean(activeSub && activeSub.planSlug !== 'free');

  let message = `${remaining} of ${limit} free matches remaining`;
  if (isPremium) {
    message = 'Unlimited gender-filter matches active';
  } else if (remaining === 0) {
    message = 'Free trial completed – Upgrade to Premium';
  }

  return {
    isPremium,
    planSlug: isPremium ? activeSub!.planSlug : 'free',
    planName: isPremium ? activeSub!.planName : 'Free',
    subscription: activeSub
      ? {
          id: activeSub._id.toString(),
          planSlug: activeSub.planSlug,
          planName: activeSub.planName,
          status: activeSub.status,
          startDate: activeSub.startDate,
          endDate: activeSub.endDate,
          autoRenew: activeSub.autoRenew,
        }
      : null,
    trial: {
      used,
      limit,
      remaining,
      exhausted: remaining === 0,
      message,
    },
    canUseGenderFilter: isPremium || remaining > 0,
  };
}

/**
 * Checks if user is eligible to enter matchmaking for the requested preference.
 * Random chat is ALWAYS allowed and never restricted by trial quota.
 */
export async function checkMatchmakingEligibility(
  userId: string,
  preference: 'random' | 'only_girls' | 'only_boys'
) {
  const status = await getTrialStatus(userId);
  if (preference === 'random') {
    return { allowed: true, requiresTrialDeduction: false, status };
  }
  if (status.isPremium) {
    return { allowed: true, requiresTrialDeduction: false, status };
  }
  if (status.trial.remaining > 0) {
    return { allowed: true, requiresTrialDeduction: true, status };
  }
  const pass = await findAvailableReferralPass(userId, preference);
  if (pass) {
    return {
      allowed: true,
      requiresTrialDeduction: true,
      usingReferralPass: true,
      passTimeLimitSeconds: pass.durationSeconds,
      status,
    };
  }
  return {
    allowed: false,
    requiresTrialDeduction: false,
    reason: 'TRIAL_EXHAUSTED',
    status,
  };
}

/**
 * Atomically deducts 1 gender-filter trial match (or consumes 1 referral video pass if trials exhausted)
 * ONLY when a match is actually established.
 */
export async function atomicDeductGenderTrial(
  userId: string,
  sessionId: string,
  preference: 'only_girls' | 'only_boys'
): Promise<{
  success: boolean;
  used: number;
  limit: number;
  remaining: number;
  deducted: boolean;
  passTimeLimitSeconds?: number;
}> {
  const activeSub = await getActiveSubscription(userId);
  if (activeSub && activeSub.planSlug !== 'free') {
    const trial = await getOrCreateTrialUsage(userId);
    return {
      success: true,
      used: trial.usedCount,
      limit: trial.quotaLimit,
      remaining: Math.max(0, trial.quotaLimit - trial.usedCount),
      deducted: false,
    };
  }

  const trial = await getOrCreateTrialUsage(userId);

  // If this exact sessionId was already recorded, treat as idempotent success without double-deducting
  if (trial.matches.some((m) => m.sessionId === sessionId)) {
    return {
      success: true,
      used: trial.usedCount,
      limit: trial.quotaLimit,
      remaining: Math.max(0, trial.quotaLimit - trial.usedCount),
      deducted: false,
    };
  }

  const updated = await TrialUsage.findOneAndUpdate(
    {
      userId,
      usedCount: { $lt: trial.quotaLimit },
      'matches.sessionId': { $ne: sessionId },
    },
    {
      $inc: { usedCount: 1 },
      $push: {
        matches: {
          sessionId,
          preference,
          createdAt: new Date(),
        },
      },
    },
    { new: true }
  );

  if (!updated) {
    // Fallback: consume an unused referral free video pass (1 min or 5 min) if available!
    const pass = await consumeReferralPass(userId, sessionId, preference);
    if (pass.consumed) {
      const latest = await TrialUsage.findOne({ userId }).lean();
      const used = latest?.usedCount ?? trial.usedCount;
      const limit = latest?.quotaLimit ?? trial.quotaLimit;
      return {
        success: true,
        used,
        limit,
        remaining: Math.max(0, limit - used),
        deducted: false,
        passTimeLimitSeconds: pass.durationSeconds,
      };
    }

    const latest = await TrialUsage.findOne({ userId }).lean();
    const used = latest?.usedCount ?? trial.usedCount;
    const limit = latest?.quotaLimit ?? trial.quotaLimit;
    return {
      success: false,
      used,
      limit,
      remaining: Math.max(0, limit - used),
      deducted: false,
    };
  }

  return {
    success: true,
    used: updated.usedCount,
    limit: updated.quotaLimit,
    remaining: Math.max(0, updated.quotaLimit - updated.usedCount),
    deducted: true,
  };
}

/**
 * Rolls back a trial deduction if match pairing fails after one side was reserved.
 */
export async function rollbackGenderTrial(userId: string, sessionId: string): Promise<void> {
  await TrialUsage.findOneAndUpdate(
    {
      userId,
      'matches.sessionId': sessionId,
    },
    {
      $inc: { usedCount: -1 },
      $pull: { matches: { sessionId } },
    }
  );
}

/**
 * Activates a subscription for a captured payment exactly once (idempotent via unique paymentId).
 */
export async function activateSubscriptionForPayment(params: {
  userId: Types.ObjectId;
  planId: Types.ObjectId;
  paymentId: Types.ObjectId;
  amountPaise: number;
}): Promise<ISubscription> {
  const existingForPayment = await Subscription.findOne({ paymentId: params.paymentId });
  if (existingForPayment) return existingForPayment;

  const plan = await SubscriptionPlan.findById(params.planId);
  if (!plan) {
    throw new Error('Subscription plan not found during activation');
  }

  const now = new Date();
  const activeSub = await getActiveSubscription(params.userId);
  // Stack cleanly if extending an existing active subscription
  const startDate = activeSub && activeSub.endDate > now ? new Date(activeSub.endDate) : now;
  const endDate = computeSubscriptionEndDate(startDate, plan.durationType, plan.durationValue);

  try {
    const subscription = await Subscription.create({
      userId: params.userId,
      planId: plan._id,
      planSlug: plan.slug,
      planName: plan.name,
      paymentId: params.paymentId,
      status: 'active',
      amountPaise: params.amountPaise,
      currency: 'INR',
      startDate: now,
      endDate,
      autoRenew: false,
    });

    await createNotification({
      userId: params.userId,
      title: `${plan.name} Activated`,
      body: `Unlimited gender filters are active until ${endDate.toISOString().slice(0, 10)}. Auto-renew is off.`,
      type: 'subscription',
      link: '/subscription',
    });

    emitSubscriptionUpdated(params.userId.toString(), {
      isPremium: true,
      planSlug: plan.slug,
      planName: plan.name,
      endDate: endDate.toISOString(),
    });

    return subscription;
  } catch (err) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      const winner = await Subscription.findOne({ paymentId: params.paymentId });
      if (winner) return winner;
    }
    throw err;
  }
}

export async function expireOverdueSubscriptions(): Promise<number> {
  const now = new Date();
  const overdue = await Subscription.find({
    status: 'active',
    endDate: { $lte: now },
  }).select('_id userId planName');

  if (overdue.length === 0) return 0;

  await Subscription.updateMany(
    { _id: { $in: overdue.map((s) => s._id) } },
    { $set: { status: 'expired', expiredAt: now } }
  );

  for (const sub of overdue) {
    const stillActive = await Subscription.exists({
      userId: sub.userId,
      status: 'active',
      endDate: { $gt: now },
    });
    if (!stillActive) {
      await createNotification({
        userId: sub.userId,
        title: 'Premium Subscription Expired',
        body: `Your ${sub.planName} has expired. Free random chat remains unlimited anytime!`,
        type: 'subscription',
        link: '/pricing',
      });
      emitSubscriptionUpdated(sub.userId.toString(), {
        isPremium: false,
        planSlug: 'free',
        planName: 'Free',
        endDate: null,
      });
    }
  }

  return overdue.length;
}
