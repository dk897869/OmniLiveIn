import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { buildAdultPayload, setupTestDb, teardownTestDb } from './setup.js';

const app = createApp();

describe('Authentication, Email Verification, Refresh Rotation & Password Reset', () => {
  beforeAll(setupTestDb);
  afterAll(teardownTestDb);

  it('rejects users under 18 years old', async () => {
    const res = await request(app)
      .post('/api/v1/auth/signup')
      .send(buildAdultPayload({ dateOfBirth: '2015-01-01' }));

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AGE_RESTRICTED');
  });

  it('registers, verifies email via OTP, rotates HttpOnly refresh cookie, detects reuse, resets password, and logs out', async () => {
    const payload = buildAdultPayload({ email: 'alice@test.local', username: 'alice_test' });
    const agent = request.agent(app);

    // 1. Signup
    const signupRes = await agent.post('/api/v1/auth/signup').send(payload);
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.success).toBe(true);
    expect(signupRes.body.data.accessToken).toBeTruthy();
    expect(signupRes.body.data.refreshToken).toBeUndefined(); // Never exposed in JSON
    expect(signupRes.headers['set-cookie']).toBeDefined();
    const firstCookie = signupRes.headers['set-cookie'][0];
    expect(firstCookie).toMatch(/HttpOnly/i);
    expect(firstCookie).toContain('omnilivein_rt=');

    const devOtp = signupRes.body.data.devVerificationOtp;
    expect(devOtp).toMatch(/^\d{6}$/);

    // 2. Verify email using OTP
    const verifyRes = await agent.post('/api/v1/auth/verify-email').send({
      email: payload.email,
      otp: devOtp,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.isEmailVerified).toBe(true);

    // 3. Refresh token rotation
    const refreshRes = await agent.post('/api/v1/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    const secondCookie = refreshRes.headers['set-cookie'][0];
    expect(secondCookie).not.toEqual(firstCookie);

    // 4. Replaying old revoked cookie triggers reuse detection
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookie.split(';')[0]);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.code).toBe('TOKEN_REUSE_DETECTED');

    // Family is revoked, so even secondCookie is now invalid
    const postReplayRes = await agent.post('/api/v1/auth/refresh');
    expect(postReplayRes.status).toBe(401);

    // 5. Forgot & reset password
    const forgotRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: payload.email });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.devResetToken;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetToken,
      password: 'NewStrongPassword2!',
      confirmPassword: 'NewStrongPassword2!',
    });
    expect(resetRes.status).toBe(200);

    // Old password fails
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: payload.email,
      password: payload.password,
    });
    expect(badLogin.status).toBe(401);

    // New password succeeds
    const goodLogin = await agent.post('/api/v1/auth/login').send({
      email: payload.email,
      password: 'NewStrongPassword2!',
    });
    expect(goodLogin.status).toBe(200);

    // 6. Logout
    const logoutRes = await agent.post('/api/v1/auth/logout');
    expect(logoutRes.status).toBe(200);
  });
});
