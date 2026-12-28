import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { Payment } from '../models/Payment.js';
import { Subscription } from '../models/Subscription.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { hmacSha256Hex } from '../utils/crypto.js';
import { buildAdultPayload, setupTestDb, teardownTestDb } from './setup.js';

const app = createApp();

describe('Razorpay Webhook HMAC Security, Idempotency & Admin RBAC', () => {
  beforeAll(setupTestDb);
  afterAll(teardownTestDb);

  it('rejects invalid webhook signatures, processes valid webhook idempotently, and activates subscription exactly once', async () => {
    const signup = await request(app).post('/api/v1/auth/signup').send(buildAdultPayload());
    const userId = signup.body.data.user.id as string;
    const plan = await SubscriptionPlan.findOne({ slug: 'monthly' });
    expect(plan).toBeTruthy();

    await Payment.create({
      userId,
      planId: plan!._id,
      planSlug: 'monthly',
      planName: 'Monthly Premium',
      invoiceNumber: 'OLI-TEST-001',
      razorpayOrderId: 'order_test_123',
      amountPaise: 60000,
      currency: 'INR',
      status: 'created',
    });

    const body = JSON.stringify({
      event: 'payment.captured',
      created_at: 1735400000,
      payload: {
        payment: {
          entity: {
            id: 'pay_test_999',
            order_id: 'order_test_123',
            amount: 60000,
            currency: 'INR',
            status: 'captured',
            method: 'upi',
          },
        },
      },
    });

    // 1. Invalid signature rejected
    const badRes = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', 'deadbeef')
      .set('X-Razorpay-Event-Id', 'evt_bad')
      .send(body);
    expect(badRes.status).toBe(400);

    // 2. Valid signature accepted
    const sig = hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, body);
    const okRes = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', sig)
      .set('X-Razorpay-Event-Id', 'evt_unique_001')
      .send(body);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.duplicate).toBe(false);

    // 3. Duplicate webhook eventId is ignored safely
    const dupRes = await request(app)
      .post('/api/v1/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', sig)
      .set('X-Razorpay-Event-Id', 'evt_unique_001')
      .send(body);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.duplicate).toBe(true);

    // Exactly ONE active subscription created
    const subs = await Subscription.find({ userId });
    expect(subs).toHaveLength(1);
    expect(subs[0].status).toBe('active');
    expect(subs[0].planSlug).toBe('monthly');
  });

  it('enforces RBAC on admin routes', async () => {
    const userSignup = await request(app).post('/api/v1/auth/signup').send(buildAdultPayload());
    const userToken = userSignup.body.data.accessToken as string;

    const denied = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(denied.status).toBe(403);

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: process.env.ADMIN_EMAIL || 'admin@omnilivein.local',
      password: process.env.ADMIN_PASSWORD || 'ChangeMeStrong!2026',
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.accessToken as string;

    const allowed = await request(app)
      .get('/api/v1/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.metrics.totalUsers).toBeGreaterThanOrEqual(2);
    expect(allowed.body.data.health.moderation.automatedModerationActive).toBe(false);

    const csvRes = await request(app)
      .get('/api/v1/admin/payments/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
  });
});
