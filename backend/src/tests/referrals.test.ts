import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { atomicDeductGenderTrial, checkMatchmakingEligibility } from '../services/subscription.service.js';
import { buildAdultPayload, setupTestDb, teardownTestDb } from './setup.js';

const app = createApp();

describe('Referral Video Call Passes (1 Friend = 1 Male + 1 Female 1-min, 3 Friends = +5 min Pass)', () => {
  beforeAll(setupTestDb);
  afterAll(teardownTestDb);

  it('grants 1 Male (60s) + 1 Female (60s) pass per friend, +5 min (300s) bonus pass at 3 friends, and enforces pass durations after trial exhaustion', async () => {
    const owner = await request(app).post('/api/v1/auth/signup').send(buildAdultPayload());
    expect(owner.status).toBe(201);
    const token = owner.body.data.accessToken as string;
    const ownerId = owner.body.data.user.id as string;

    const sum0 = await request(app)
      .get('/api/v1/referrals/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(sum0.status).toBe(200);
    const code = sum0.body.data.code as string;
    expect(code).toMatch(/^OMNI/);

    // Self-referral blocked
    const selfRes = await request(app)
      .post('/api/v1/referrals/apply')
      .set('Authorization', `Bearer ${token}`)
      .send({ code });
    expect(selfRes.status).toBe(400);

    // 1st friend signs up -> referrer gets 1 Male (60s) + 1 Female (60s) pass
    await request(app).post('/api/v1/auth/signup').send(buildAdultPayload({ referralCode: code }));
    const sum1 = await request(app)
      .get('/api/v1/referrals/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(sum1.body.data.referralCount).toBe(1);
    expect(sum1.body.data.available.maleOneMinPasses).toBe(1);
    expect(sum1.body.data.available.femaleOneMinPasses).toBe(1);
    expect(sum1.body.data.available.fiveMinAnyPasses).toBe(0);

    // 2nd & 3rd friends sign up -> 3rd triggers 5-min (300s) bonus pass!
    await request(app).post('/api/v1/auth/signup').send(buildAdultPayload({ referralCode: code }));
    await request(app).post('/api/v1/auth/signup').send(buildAdultPayload({ referralCode: code }));
    const sum3 = await request(app)
      .get('/api/v1/referrals/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(sum3.body.data.referralCount).toBe(3);
    expect(sum3.body.data.milestone3Unlocked).toBe(true);
    expect(sum3.body.data.available.maleOneMinPasses).toBe(3);
    expect(sum3.body.data.available.femaleOneMinPasses).toBe(3);
    expect(sum3.body.data.available.fiveMinAnyPasses).toBe(1);

    // Exhaust the 2 default free trial matches
    expect((await atomicDeductGenderTrial(ownerId, 't1', 'only_girls')).deducted).toBe(true);
    expect((await atomicDeductGenderTrial(ownerId, 't2', 'only_boys')).deducted).toBe(true);

    // Still eligible thanks to referral pass -> returns exact 60s time limit!
    const eligMale = await checkMatchmakingEligibility(ownerId, 'only_boys');
    expect(eligMale.allowed).toBe(true);
    expect(eligMale.passTimeLimitSeconds).toBe(60);

    // Consume 1 Male 1-min pass on match
    const useMale = await atomicDeductGenderTrial(ownerId, 'pass_sess_1', 'only_boys');
    expect(useMale.success).toBe(true);
    expect(useMale.passTimeLimitSeconds).toBe(60);

    // Order ID still works on UPI QR pending order & order history
    const intent = await request(app)
      .post('/api/v1/payments/create-intent')
      .set('Authorization', `Bearer ${token}`)
      .send({ planSlug: 'monthly', method: 'upi_qr' });
    expect(intent.status).toBe(201);
    expect(intent.body.data.orderId).toMatch(/^ORD-/);
    expect(intent.body.data.upiUri).toContain('upi://pay?');
  });
});
