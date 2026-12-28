import http from 'http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { io as ioClient, type Socket } from 'socket.io-client';
import { createApp } from '../app.js';
import { createSocketServer } from '../sockets/index.js';
import { BlockedUser } from '../models/BlockedUser.js';
import { getTrialStatus } from '../services/subscription.service.js';
import { buildAdultPayload, setupTestDb, teardownTestDb } from './setup.js';

let server: http.Server;
let baseUrl: string;
const app = createApp();

function connectSocket(token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = ioClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
    });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function waitForEvent<T = unknown>(socket: Socket, event: string, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

describe('Real-Time Socket.IO Matchmaking, Chat, WebRTC Signaling, Trial & Block', () => {
  beforeAll(async () => {
    await setupTestDb();
    server = http.createServer(app);
    createSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await teardownTestDb();
  });

  it('matches two authenticated users, exchanges messages, WebRTC signals, handles trial only on match, and respects blocks', async () => {
    const boySignup = await request(app).post('/api/v1/auth/signup').send(buildAdultPayload({ gender: 'male' }));
    const girlSignup = await request(app).post('/api/v1/auth/signup').send(buildAdultPayload({ gender: 'female' }));

    const boyId = boySignup.body.data.user.id as string;
    const boyToken = boySignup.body.data.accessToken as string;
    const girlId = girlSignup.body.data.user.id as string;
    const girlToken = girlSignup.body.data.accessToken as string;

    const boy = await connectSocket(boyToken);
    const girl = await connectSocket(girlToken);

    try {
      // 1. Boy searches for only_girls while no girl is waiting -> NO trial deducted!
      const searchingPromise = waitForEvent(boy, 'match:searching');
      boy.emit('match:join', { mode: 'text', preference: 'only_girls' });
      await searchingPromise;

      const trialWhileSearching = await getTrialStatus(boyId);
      expect(trialWhileSearching.trial.used).toBe(0);

      // 2. Girl joins random text chat -> instant match, boy's trial deducted ONCE!
      const boyFoundP = waitForEvent<{ sessionId: string }>(boy, 'match:found');
      const girlFoundP = waitForEvent<{ sessionId: string }>(girl, 'match:found');
      girl.emit('match:join', { mode: 'text', preference: 'random' });

      const [boyFound, girlFound] = await Promise.all([boyFoundP, girlFoundP]);
      expect(boyFound.sessionId).toBe(girlFound.sessionId);

      const trialAfterMatch = await getTrialStatus(boyId);
      expect(trialAfterMatch.trial.used).toBe(1);
      const girlTrialAfterMatch = await getTrialStatus(girlId);
      expect(girlTrialAfterMatch.trial.used).toBe(0); // Girl used random

      // 3. Real-time chat message + ack
      const msgReceivedP = waitForEvent<{ content: string; clientMessageId: string }>(girl, 'chat:message');
      const ack = await new Promise<{ ok: boolean }>((resolve) => {
        boy.emit(
          'chat:message',
          { sessionId: boyFound.sessionId, clientMessageId: 'm1', content: 'Hello from OmniLiveIn!' },
          resolve
        );
      });
      expect(ack.ok).toBe(true);
      const received = await msgReceivedP;
      expect(received.content).toBe('Hello from OmniLiveIn!');

      // 4. WebRTC signaling upgrade
      const reqReceivedP = waitForEvent<{ sessionId: string }>(girl, 'video:request');
      boy.emit('video:request', { sessionId: boyFound.sessionId });
      await reqReceivedP;

      const acceptBoyP = waitForEvent<{ isInitiator: boolean }>(boy, 'video:accept');
      girl.emit('video:accept', { sessionId: girlFound.sessionId });
      await acceptBoyP;

      const offerReceivedP = waitForEvent<{ sdp: { type: string; sdp: string } }>(girl, 'webrtc:offer');
      boy.emit('webrtc:offer', {
        sessionId: boyFound.sessionId,
        sdp: { type: 'offer', sdp: 'v=0-mock-sdp-offer' },
      });
      const offer = await offerReceivedP;
      expect(offer.sdp.type).toBe('offer');

      // 5. Block user ends session and prevents re-matching
      const endedP = waitForEvent(boy, 'match:ended');
      await new Promise((resolve) => {
        girl.emit('user:block', { sessionId: girlFound.sessionId }, resolve);
      });
      await endedP;

      const blockExists = await BlockedUser.exists({ blockerId: girlId, blockedUserId: boyId });
      expect(blockExists).toBeTruthy();

      // Re-joining should NOT match blocked pair
      const sBoy = waitForEvent(boy, 'match:searching');
      const sGirl = waitForEvent(girl, 'match:searching');
      boy.emit('match:join', { mode: 'text', preference: 'random' });
      girl.emit('match:join', { mode: 'text', preference: 'random' });
      await Promise.all([sBoy, sGirl]);
    } finally {
      boy.disconnect();
      girl.disconnect();
    }
  });
});
