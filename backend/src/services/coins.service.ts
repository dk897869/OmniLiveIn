import crypto from 'crypto';
import type { Types } from 'mongoose';
import { CoinTransaction, type CoinTransactionType } from '../models/CoinTransaction.js';
import { Payment } from '../models/Payment.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { TrialUsage } from '../models/TrialUsage.js';
import { User, type IUser } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotification } from './notification.service.js';
import { activateSubscriptionForPayment, getOrCreateTrialUsage } from './subscription.service.js';

export const WELCOME_BONUS_COINS = 50;
export const REFERRAL_PER_FRIEND_COINS = 50;
export const REFERRAL_10_TOTAL_COINS = 750;
export const REFERRAL_10_BONUS_EXTRA = REFERRAL_10_TOTAL_COINS - REFERRAL_PER_FRIEND_COINS * 10; // 250 bonus -> 750 total
export const GENDER_FILTER_COIN_COST = 25;

// Escalating 7-day check-in rewards (strictly between 1 and 20 coins per day)
export const CHECKIN_REWARDS_7_DAYS = [3, 5, 7, 10, 12, 15, 20] as const;

export const COIN_TASKS = [
  {
    id: 'verify_email',
    title: 'Verify Your Email',
    description: 'Confirm your email address via OTP or link',
    coins: 25,
    href: '/verify-email',
  },
  {
    id: 'complete_profile',
    title: 'Complete Your Profile',
    description: 'Add your bio, date of birth, gender & country',
    coins: 20,
    href: '/profile',
  },
  {
    id: 'upload_avatar',
    title: 'Upload Profile Photo',
    description: 'Add a profile picture so your account stands out',
    coins: 15,
    href: '/profile',
  },
  {
    id: 'first_chat',
    title: 'Complete 1 Chat Session',
    description: 'Finish your first text or video chat with someone new',
    coins: 20,
    href: '/searching?mode=text&preference=random',
  },
  {
    id: 'first_video_call',
    title: 'Complete 1 Video Call',
    description: 'Complete a peer-to-peer WebRTC video call session',
    coins: 30,
    href: '/searching?mode=video&preference=random',
  },
  {
    id: 'invite_friend',
    title: 'Invite 1 Friend',
    description: 'Share your referral link (50 coins/friend • 750 coins at 10 friends)',
    coins: 50,
    href: '/rewards',
  },
] as const;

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

function getTodayUtcKey(offsetDays = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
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

export async function creditCoins(params: {
  userId: string | Types.ObjectId;
  amount: number;
  type: CoinTransactionType;
  description: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
}): Promise<{ credited: boolean; balance: number }> {
  if (params.amount <= 0) throw new Error('Credit amount must be positive');

  // Guard duplicate credits via unique idempotencyKey
  const existing = await CoinTransaction.findOne({ idempotencyKey: params.idempotencyKey }).lean();
  if (existing) {
    return { credited: false, balance: existing.balanceAfter };
  }

  const updated = await User.findByIdAndUpdate(
    params.userId,
    { $inc: { coinBalance: params.amount } },
    { new: true }
  ).select('coinBalance');

  if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  try {
    await CoinTransaction.create({
      userId: params.userId,
      type: params.type,
      amount: params.amount,
      balanceAfter: updated.coinBalance,
      description: params.description,
      idempotencyKey: params.idempotencyKey,
      metadata: params.metadata,
    });
    return { credited: true, balance: updated.coinBalance };
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) {
      // Concurrent duplicate credit detected — roll back balance increment
      const rolledBack = await User.findByIdAndUpdate(
        params.userId,
        { $inc: { coinBalance: -params.amount } },
        { new: true }
      ).select('coinBalance');
      return { credited: false, balance: rolledBack?.coinBalance ?? updated.coinBalance };
    }
    throw err;
  }
}

export async function debitCoins(params: {
  userId: string | Types.ObjectId;
  amount: number;
  type: CoinTransactionType;
  description: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
}): Promise<{ balance: number }> {
  if (params.amount <= 0) throw new Error('Debit amount must be positive');

  const existing = await CoinTransaction.findOne({ idempotencyKey: params.idempotencyKey }).lean();
  if (existing) return { balance: existing.balanceAfter };

  const updated = await User.findOneAndUpdate(
    { _id: params.userId, coinBalance: { $gte: params.amount } },
    { $inc: { coinBalance: -params.amount } },
    { new: true }
  ).select('coinBalance');

  if (!updated) {
    throw new AppError(
      `Insufficient coins. You need ${params.amount} coins for this action.`,
      400,
      'INSUFFICIENT_COINS'
    );
  }

  await CoinTransaction.create({
    userId: params.userId,
    type: params.type,
    amount: -params.amount,
    balanceAfter: updated.coinBalance,
    description: params.description,
    idempotencyKey: params.idempotencyKey,
    metadata: params.metadata,
  });

  return { balance: updated.coinBalance };
}

export async function awardWelcomeBonus(userId: string | Types.ObjectId): Promise<void> {
  const result = await creditCoins({
    userId,
    amount: WELCOME_BONUS_COINS,
    type: 'welcome_bonus',
    description: 'First-time joining bonus (50 coins)',
    idempotencyKey: `welcome_bonus:${userId.toString()}`,
  });

  if (result.credited) {
    await ensureReferralCode(userId);
    await createNotification({
      userId,
      title: 'Welcome Bonus: +50 Coins!',
      body: 'Thanks for joining OmniLiveIn! You received 50 coins to unlock gender filters or put toward Premium.',
      type: 'system',
      link: '/rewards',
    }).catch(() => undefined);
  }
}

export async function applyReferralCode(
  newUserId: string | Types.ObjectId,
  rawCode: string
): Promise<{ applied: boolean; referrerRewarded?: number; milestoneAwarded?: boolean }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { applied: false };

  const referrer = await User.findOne({ referralCode: code, status: { $ne: 'deleted' } });
  if (!referrer) {
    throw new AppError('Invalid referral code', 404, 'INVALID_REFERRAL_CODE');
  }
  if (referrer._id.toString() === newUserId.toString()) {
    throw new AppError('You cannot use your own referral code', 400, 'SELF_REFERRAL');
  }

  // Atomically attach referredBy ONLY if not already set
  const linked = await User.findOneAndUpdate(
    { _id: newUserId, referredBy: { $exists: false } },
    { $set: { referredBy: referrer._id } },
    { new: true }
  );
  if (!linked) {
    throw new AppError('Referral code already applied on this account', 409, 'REFERRAL_ALREADY_USED');
  }

  const updatedReferrer = await User.findByIdAndUpdate(
    referrer._id,
    { $inc: { referralCount: 1 } },
    { new: true }
  ).select('referralCount referralMilestone10Claimed');

  // Award 50 coins per friend
  const perFriend = await creditCoins({
    userId: referrer._id,
    amount: REFERRAL_PER_FRIEND_COINS,
    type: 'referral_bonus',
    description: 'Referral bonus: 1 friend joined (+50 coins)',
    idempotencyKey: `referral:${newUserId.toString()}`,
    metadata: { referredUserId: newUserId.toString() },
  });

  let milestoneAwarded = false;
  if (
    updatedReferrer &&
    updatedReferrer.referralCount >= 10 &&
    !updatedReferrer.referralMilestone10Claimed
  ) {
    const claimed = await User.findOneAndUpdate(
      { _id: referrer._id, referralMilestone10Claimed: false },
      { $set: { referralMilestone10Claimed: true } },
      { new: true }
    );
    if (claimed) {
      await creditCoins({
        userId: referrer._id,
        amount: REFERRAL_10_BONUS_EXTRA,
        type: 'referral_milestone',
        description: '10-friend milestone bonus (+250 bonus → 750 total coins!)',
        idempotencyKey: `referral_milestone_10:${referrer._id.toString()}`,
        metadata: { totalForTenFriends: REFERRAL_10_TOTAL_COINS },
      });
      milestoneAwarded = true;
      await createNotification({
        userId: referrer._id,
        title: '10-Friend Milestone Unlocked!',
        body: 'You reached 10 referrals and earned +250 bonus coins (750 coins total)!',
        type: 'system',
        link: '/rewards',
      }).catch(() => undefined);
    }
  } else if (perFriend.credited) {
    await createNotification({
      userId: referrer._id,
      title: 'Referral Bonus: +50 Coins!',
      body: `A friend joined using your link. Referrals: ${updatedReferrer?.referralCount ?? 1}/10 toward 750 total coins.`,
      type: 'system',
      link: '/rewards',
    }).catch(() => undefined);
  }

  return {
    applied: true,
    referrerRewarded: REFERRAL_PER_FRIEND_COINS + (milestoneAwarded ? REFERRAL_10_BONUS_EXTRA : 0),
    milestoneAwarded,
  };
}

export async function claimDailyCheckIn(userId: string) {
  const today = getTodayUtcKey(0);
  const yesterday = getTodayUtcKey(-1);

  const user = await User.findById(userId).select('checkInStreak lastCheckInDate coinBalance');
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  if (user.lastCheckInDate === today) {
    throw new AppError('Daily check-in already claimed today. Come back tomorrow!', 409, 'ALREADY_CHECKED_IN');
  }

  const nextStreak =
    user.lastCheckInDate === yesterday && user.checkInStreak < 7 ? user.checkInStreak + 1 : 1;
  const rewardCoins = CHECKIN_REWARDS_7_DAYS[nextStreak - 1];

  const updated = await User.findOneAndUpdate(
    { _id: userId, lastCheckInDate: { $ne: today } },
    { $set: { checkInStreak: nextStreak, lastCheckInDate: today } },
    { new: true }
  );
  if (!updated) {
    throw new AppError('Daily check-in already claimed today', 409, 'ALREADY_CHECKED_IN');
  }

  const credited = await creditCoins({
    userId,
    amount: rewardCoins,
    type: 'daily_checkin',
    description: `Day ${nextStreak} daily check-in reward (+${rewardCoins} coins)`,
    idempotencyKey: `checkin:${userId}:${today}`,
    metadata: { day: nextStreak, date: today },
  });

  return {
    day: nextStreak,
    rewardCoins,
    coinBalance: credited.balance,
    checkInStreak: nextStreak,
    claimedToday: true,
  };
}

function isTaskEligible(user: IUser, taskId: string): boolean {
  switch (taskId) {
    case 'verify_email':
      return Boolean(user.isEmailVerified);
    case 'complete_profile':
      return Boolean(user.dateOfBirth && user.ageConfirmed && user.bio && user.bio.trim().length > 0);
    case 'upload_avatar':
      return Boolean(user.avatarUrl && user.avatarUrl.trim().length > 0);
    case 'first_chat':
      return (user.stats?.totalChats ?? 0) >= 1;
    case 'first_video_call':
      return (user.stats?.totalVideoCalls ?? 0) >= 1;
    case 'invite_friend':
      return (user.referralCount ?? 0) >= 1;
    default:
      return false;
  }
}

export async function claimTaskReward(userId: string, taskId: string) {
  const task = COIN_TASKS.find((t) => t.id === taskId);
  if (!task) throw new AppError('Unknown task', 404, 'TASK_NOT_FOUND');

  // Referral bonus is already granted automatically per referral
  if (taskId === 'invite_friend') {
    throw new AppError(
      'Invite Friend bonus (50 coins/friend) is credited automatically when a friend joins.',
      400,
      'AUTO_CREDITED_TASK'
    );
  }

  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  if (!isTaskEligible(user, taskId)) {
    throw new AppError('Complete this task first before claiming its reward.', 400, 'TASK_NOT_COMPLETED');
  }

  const result = await creditCoins({
    userId,
    amount: task.coins,
    type: 'task_reward',
    description: `Task completed: ${task.title} (+${task.coins} coins)`,
    idempotencyKey: `task:${taskId}:${userId}`,
    metadata: { taskId },
  });

  if (!result.credited) {
    throw new AppError('Task reward already claimed.', 409, 'TASK_ALREADY_CLAIMED');
  }

  return {
    taskId,
    coinsEarned: task.coins,
    coinBalance: result.balance,
  };
}

export async function redeemExtraGenderFilterMatch(userId: string) {
  const key = `spend_filter:${userId}:${crypto.randomUUID()}`;
  const debited = await debitCoins({
    userId,
    amount: GENDER_FILTER_COIN_COST,
    type: 'spend_gender_filter',
    description: 'Unlocked 1 extra Gender-Filter match (video/text)',
    idempotencyKey: key,
  });

  const trial = await getOrCreateTrialUsage(userId);
  const updatedTrial = await TrialUsage.findOneAndUpdate(
    { _id: trial._id },
    { $inc: { quotaLimit: 1 } },
    { new: true }
  );

  return {
    coinBalance: debited.balance,
    remainingGenderFilterMatches: Math.max(
      0,
      (updatedTrial?.quotaLimit ?? trial.quotaLimit + 1) - (updatedTrial?.usedCount ?? trial.usedCount)
    ),
  };
}

export async function redeemSubscriptionWithCoins(
  userId: string,
  planSlug: 'weekly' | 'monthly' | 'quarterly'
) {
  const plan = await SubscriptionPlan.findOne({
    slug: planSlug,
    isActive: true,
    allowsGenderFilter: true,
  });
  if (!plan) throw new AppError('Selected plan is not available', 404, 'PLAN_NOT_FOUND');

  // Transparent parity: 1 coin = ₹1
  const requiredCoins = plan.priceInr;
  const orderId = generateOrderId();
  const invoiceNumber = generateInvoiceNumber();

  const debited = await debitCoins({
    userId,
    amount: requiredCoins,
    type: 'spend_subscription',
    description: `Purchased ${plan.name} using ${requiredCoins} coins (${orderId})`,
    idempotencyKey: `sub_coins:${orderId}`,
    metadata: { planSlug, orderId },
  });

  const payment = await Payment.create({
    userId,
    planId: plan._id,
    planSlug: plan.slug,
    planName: plan.name,
    orderId,
    invoiceNumber,
    razorpayOrderId: orderId, // Reuse unique orderId slot for non-Razorpay coin order
    amountPaise: plan.amountPaise,
    coinsUsed: requiredCoins,
    currency: 'INR',
    status: 'captured',
    method: 'coins',
    verifiedAt: new Date(),
    subscriptionActivated: true,
  });

  const subscription = await activateSubscriptionForPayment({
    userId: payment.userId,
    planId: plan._id,
    paymentId: payment._id,
    amountPaise: plan.amountPaise,
  });

  return {
    coinBalance: debited.balance,
    order: {
      id: payment._id.toString(),
      orderId,
      invoiceNumber,
      planName: plan.name,
      amountInr: plan.priceInr,
      coinsUsed: requiredCoins,
      method: 'coins',
      status: 'captured',
    },
    subscription: {
      id: subscription._id.toString(),
      planSlug: subscription.planSlug,
      planName: subscription.planName,
      startDate: subscription.startDate,
      endDate: subscription.endDate,
      status: subscription.status,
    },
  };
}

export async function getCoinSummary(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const referralCode = await ensureReferralCode(user._id);
  const today = getTodayUtcKey(0);
  const yesterday = getTodayUtcKey(-1);
  const claimedToday = user.lastCheckInDate === today;
  const activeStreak =
    user.lastCheckInDate === today || user.lastCheckInDate === yesterday ? user.checkInStreak : 0;

  const [transactions, claimedDocs] = await Promise.all([
    CoinTransaction.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
    CoinTransaction.find({ userId, type: 'task_reward' }).select('metadata').lean(),
  ]);

  const claimedTaskIds = new Set(
    claimedDocs.map((d) => String((d.metadata as { taskId?: string } | undefined)?.taskId ?? ''))
  );

  const tasks = COIN_TASKS.map((t) => ({
    ...t,
    completed: isTaskEligible(user, t.id),
    claimed: t.id === 'invite_friend' ? false : claimedTaskIds.has(t.id),
    autoCredited: t.id === 'invite_friend',
  }));

  return {
    coinBalance: user.coinBalance ?? 0,
    welcomeBonusCoins: WELCOME_BONUS_COINS,
    genderFilterCoinCost: GENDER_FILTER_COIN_COST,
    referral: {
      code: referralCode,
      count: user.referralCount ?? 0,
      perFriendCoins: REFERRAL_PER_FRIEND_COINS,
      milestoneTarget: 10,
      milestoneTotalCoins: REFERRAL_10_TOTAL_COINS,
      milestoneExtraCoins: REFERRAL_10_BONUS_EXTRA,
      milestoneClaimed: Boolean(user.referralMilestone10Claimed),
      hasUsedReferral: Boolean(user.referredBy),
    },
    checkIn: {
      streak: activeStreak,
      claimedToday,
      nextDay: activeStreak >= 7 ? 1 : activeStreak + 1,
      rewards: CHECKIN_REWARDS_7_DAYS,
    },
    tasks,
    transactions: transactions.map((tx) => ({
      id: tx._id.toString(),
      type: tx.type,
      amount: tx.amount,
      balanceAfter: tx.balanceAfter,
      description: tx.description,
      createdAt: tx.createdAt,
    })),
  };
}
