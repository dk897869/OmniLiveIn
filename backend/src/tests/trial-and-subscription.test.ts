import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { computeSubscriptionEndDate } from '../config/plans.js';
import { Subscription } from '../models/Subscription.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import {
  atomicDeductGenderTrial,
  checkMatchmakingEligibility,
  expireOverdueSubscriptions,
  getTrialStatus,
} from '../services/subscription.service.js';
import { buildAdultPayload, setupTestDb, teardownTestDb } from './setup.js';

const app = createApp();

describe('Trial Quota, Concurrency & Subscription Expiry', () => {
  beforeAll(setupTestDb);
  afterAll(teardownTestDb);

  it('serves exact INR plan catalog from backend DB', async () => {
    const res = await request(app).get('/api/v1/plans');
    expect(res.status).toBe(200);
    const plans = res.body.data.plans as Array<{ slug: string; priceInr: number; recommended: boolean }>;
    expect(plans.find((p) => p.slug === 'free')?.priceInr).toBe(0);
    expect(plans.find((p) => p.slug === 'weekly')?.priceInr).toBe(200);
    expect(plans.find((p) => p.slug === 'monthly')?.priceInr).toBe(600);
    expect(plans.find((p) => p.slug === 'monthly')?.recommended).toBe(true);
    expect(plans.find((p) => p.slug === 'quarterly')?.priceInr).toBe(1600);
  });

  it('computes calendar month end dates accurately including month-end clamping', () => {
    const jan31 = new Date('2026-01-31T00:00:00.000Z');
    const oneMonth = computeSubscriptionEndDate(jan31, 'calendar_months', 1);
    expect(oneMonth.toISOString().slice(0, 10)).toBe('2026-02-28');

    const threeMonths = computeSubscriptionEndDate(jan31, 'calendar_months', 3);
    expect(threeMonths.toISOString().slice(0, 10)).toBe('2026-04-30');
  });

  it('allows exactly 2 free gender-filter matches, blocks 3rd, keeps random free, and prevents concurrent bypass', async () => {
    const signup = await request(app)
      .post('/api/v1/auth/signup')
      .send(buildAdultPayload({ gender: 'male' }));
    const userId = signup.body.data.user.id as string;

    // Initial: 2 of 2 remaining
    const initial = await getTrialStatus(userId);
    expect(initial.trial.remaining).toBe(2);
    expect(initial.trial.message).toBe('2 of 2 free matches remaining');

    // Race 5 concurrent deductions at once -> only 2 should succeed!
    const attempts = await Promise.all([
      atomicDeductGenderTrial(userId, 'sess_1', 'only_girls'),
      atomicDeductGenderTrial(userId, 'sess_2', 'only_girls'),
      atomicDeductGenderTrial(userId, 'sess_3', 'only_girls'),
      atomicDeductGenderTrial(userId, 'sess_4', 'only_boys'),
      atomicDeductGenderTrial(userId, 'sess_5', 'only_girls'),
    ]);

    const succeeded = attempts.filter((a) => a.success && a.deducted);
    expect(succeeded).toHaveLength(2);

    // Exhausted state
    const after = await getTrialStatus(userId);
    expect(after.trial.used).toBe(2);
    expect(after.trial.remaining).toBe(0);
    expect(after.trial.message).toBe('Free trial completed – Upgrade to Premium');

    // 3rd gender-filter request denied
    const genderCheck = await checkMatchmakingEligibility(userId, 'only_girls');
    expect(genderCheck.allowed).toBe(false);
    expect(genderCheck.reason).toBe('TRIAL_EXHAUSTED');

    // Random chat ALWAYS allowed even after exhaustion
    const randomCheck = await checkMatchmakingEligibility(userId, 'random');
    expect(randomCheck.allowed).toBe(true);
  });

  it('expires overdue subscriptions and restores free random-chat access', async () => {
    const signup = await request(app).post('/api/v1/auth/signup').send(buildAdultPayload());
    const userId = signup.body.data.user.id as string;
    const monthly = await SubscriptionPlan.findOne({ slug: 'monthly' });
    expect(monthly).toBeTruthy();

    await Subscription.create({
      userId,
      planId: monthly!._id,
      planSlug: 'monthly',
      planName: 'Monthly Premium',
      status: 'active',
      amountPaise: 60000,
      currency: 'INR',
      startDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() - 1000), // Already expired
      autoRenew: false,
    });

    const expiredCount = await expireOverdueSubscriptions();
    expect(expiredCount).toBeGreaterThanOrEqual(1);

    const status = await getTrialStatus(userId);
    expect(status.isPremium).toBe(false);
    expect(status.planSlug).toBe('free');

    const randomCheck = await checkMatchmakingEligibility(userId, 'random');
    expect(randomCheck.allowed).toBe(true);
  });
});
