import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { creditCoins } from '../services/coins.service.js';
import { buildAdultPayload, setupTestDb, teardownTestDb } from './setup.js';

const app = createApp();

describe('Coins Wallet, Welcome Bonus, Referral 750 Milestone, 7-Day Check-In, Tasks & Coin Payments', () => {
  beforeAll(setupTestDb);
  afterAll(teardownTestDb);

  it('awards 50-coin welcome bonus, 50/friend referral, 750 total at 10 friends, 1-20 daily check-in, verified tasks, and coin redemption with proper Order ID', async () => {
    // 1. First user registers -> receives 50-coin welcome bonus
    const refRes = await request(app).post('/api/v1/auth/signup').send(buildAdultPayload());
    expect(refRes.status).toBe(201);
    const referrerToken = refRes.body.data.accessToken as string;
    const referrerId = refRes.body.data.user.id as string;
    expect(refRes.body.data.user.coinBalance).toBe(50);

    const summary0 = await request(app)
      .get('/api/v1/coins/summary')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(summary0.status).toBe(200);
    const refCode = summary0.body.data.referral.code as string;
    expect(refCode).toMatch(/^OMNI/);

    // 2. Self-referral rejected
    const selfRef = await request(app)
      .post('/api/v1/coins/apply-referral')
      .set('Authorization', `Bearer ${referrerToken}`)
      .send({ code: refCode });
    expect(selfRef.status).toBe(400);

    // 3. 1 friend joins with refCode -> referrer gets +50 coins (total 100)
    const friend1 = await request(app)
      .post('/api/v1/auth/signup')
      .send(buildAdultPayload({ referralCode: refCode }));
    expect(friend1.status).toBe(201);
    expect(friend1.body.data.user.coinBalance).toBe(50); // Friend also gets welcome 50 coins

    const after1 = await request(app)
      .get('/api/v1/coins/summary')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(after1.body.data.referral.count).toBe(1);
    expect(after1.body.data.coinBalance).toBe(100); // 50 welcome + 50 referral

    // 4. 9 more friends join -> 10 total referrals = 500 + 250 bonus = 750 referral coins (+50 welcome = 800 total!)
    for (let i = 0; i < 9; i++) {
      const f = await request(app)
        .post('/api/v1/auth/signup')
        .send(buildAdultPayload({ referralCode: refCode }));
      expect(f.status).toBe(201);
    }

    const after10 = await request(app)
      .get('/api/v1/coins/summary')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(after10.body.data.referral.count).toBe(10);
    expect(after10.body.data.referral.milestoneClaimed).toBe(true);
    expect(after10.body.data.coinBalance).toBe(800); // 50 welcome + 750 (10-friend total)

    // 5. Daily check-in awards between 1 and 20 coins and blocks duplicate claim same day
    const checkIn = await request(app)
      .post('/api/v1/coins/check-in')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(checkIn.status).toBe(200);
    expect(checkIn.body.data.rewardCoins).toBeGreaterThanOrEqual(1);
    expect(checkIn.body.data.rewardCoins).toBeLessThanOrEqual(20);

    const dupCheckIn = await request(app)
      .post('/api/v1/coins/check-in')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(dupCheckIn.status).toBe(409);

    // 6. Task verification: email not verified yet -> blocked; after verifying -> claimed once
    const badTask = await request(app)
      .post('/api/v1/coins/tasks/verify_email/claim')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(badTask.status).toBe(400);

    await User.findByIdAndUpdate(referrerId, { $set: { isEmailVerified: true } });
    const goodTask = await request(app)
      .post('/api/v1/coins/tasks/verify_email/claim')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(goodTask.status).toBe(200);
    expect(goodTask.body.data.coinsEarned).toBe(25);

    const dupTask = await request(app)
      .post('/api/v1/coins/tasks/verify_email/claim')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(dupTask.status).toBe(409);

    // 7. Spend 25 coins to unlock 1 extra gender-filter match credit
    const filterUnlock = await request(app)
      .post('/api/v1/coins/unlock-gender-filter')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(filterUnlock.status).toBe(200);
    expect(filterUnlock.body.data.remainingGenderFilterMatches).toBe(3);

    // 8. Purchase Weekly Premium (200 coins) -> creates real Order ID + Invoice + active subscription
    const redeemSub = await request(app)
      .post('/api/v1/coins/redeem-subscription')
      .set('Authorization', `Bearer ${referrerToken}`)
      .send({ planSlug: 'weekly' });
    expect(redeemSub.status).toBe(201);
    expect(redeemSub.body.data.order.orderId).toMatch(/^ORD-/);
    expect(redeemSub.body.data.order.invoiceNumber).toMatch(/^OLI-/);
    expect(redeemSub.body.data.subscription.planSlug).toBe('weekly');

    // 9. Create pending UPI QR order with proper Order ID & verify mark-failed + order history
    const intent = await request(app)
      .post('/api/v1/payments/create-intent')
      .set('Authorization', `Bearer ${referrerToken}`)
      .send({ planSlug: 'monthly', method: 'upi_qr' });
    expect(intent.status).toBe(201);
    expect(intent.body.data.orderId).toMatch(/^ORD-/);
    expect(intent.body.data.upiUri).toContain('upi://pay?');

    const failed = await request(app)
      .post('/api/v1/payments/mark-failed')
      .set('Authorization', `Bearer ${referrerToken}`)
      .send({ orderId: intent.body.data.orderId, reason: 'Cancelled test' });
    expect(failed.status).toBe(200);
    expect(failed.body.data.status).toBe('failed');

    const history = await request(app)
      .get('/api/v1/payments/history')
      .set('Authorization', `Bearer ${referrerToken}`);
    expect(history.status).toBe(200);
    expect(history.body.data.length).toBeGreaterThanOrEqual(2);
    expect(history.body.data[0].orderId).toMatch(/^ORD-/);

    // Ensure idempotent credit helper never double-credits
    const c1 = await creditCoins({
      userId: referrerId,
      amount: 10,
      type: 'admin_adjustment',
      description: 'Test once',
      idempotencyKey: 'idem_once_1',
    });
    const c2 = await creditCoins({
      userId: referrerId,
      amount: 10,
      type: 'admin_adjustment',
      description: 'Test once',
      idempotencyKey: 'idem_once_1',
    });
    expect(c1.credited).toBe(true);
    expect(c2.credited).toBe(false);
  });
});
