import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { logger } from '../config/logger.js';
import { AppSettings } from '../models/AppSettings.js';
import { BlockedUser } from '../models/BlockedUser.js';
import { ChatSession } from '../models/ChatSession.js';
import { Message } from '../models/Message.js';
import { Report } from '../models/Report.js';
import { UserSession } from '../models/UserSession.js';
import { endActiveMatch, joinMatchmaking } from '../matchmaking/engine.js';
import { matchmakingStore } from '../matchmaking/store.js';
import { sanitizeText } from '../utils/crypto.js';
import { getModerationProvider } from '../services/moderation.service.js';
import { SocketRateLimiter } from './rateLimit.js';
import type { SocketUser } from '../types/socket.js';

const matchJoinSchema = z.object({
  mode: z.enum(['text', 'video']),
  preference: z.enum(['random', 'only_girls', 'only_boys']),
  language: z.string().trim().max(20).optional(),
  country: z.string().trim().max(60).optional(),
});

const chatMessageSchema = z.object({
  sessionId: z.string().min(4).max(100),
  clientMessageId: z.string().min(2).max(100),
  content: z.string().min(1).max(2000),
});

const sessionOnlySchema = z.object({
  sessionId: z.string().min(4).max(100),
});

const signalSchema = z.object({
  sessionId: z.string().min(4).max(100),
  sdp: z
    .object({
      type: z.enum(['offer', 'answer', 'pranswer', 'rollback']),
      sdp: z.string().optional(),
    })
    .passthrough()
    .optional(),
  candidate: z
    .object({
      candidate: z.string().optional(),
      sdpMid: z.string().nullable().optional(),
      sdpMLineIndex: z.number().nullable().optional(),
      usernameFragment: z.string().nullable().optional(),
    })
    .passthrough()
    .optional(),
});

const reportEventSchema = z.object({
  sessionId: z.string().min(4).max(100),
  reason: z.enum([
    'harassment',
    'nudity_inappropriate',
    'spam_scam',
    'underage_concern',
    'hate_speech',
    'impersonation',
    'other',
  ]),
  description: z.string().max(1000).optional().default(''),
});

const limiter = new SocketRateLimiter();
const reconnectTimers = new Map<string, NodeJS.Timeout>();

function getPartner(sessionId: string, userId: string) {
  const match = matchmakingStore.getSession(sessionId);
  if (!match) return null;
  if (match.userA.userId === userId) return { match, self: match.userA, partner: match.userB };
  if (match.userB.userId === userId) return { match, self: match.userB, partner: match.userA };
  return null;
}

export async function broadcastOnlineCount(io: Server): Promise<void> {
  const onlineUsers = await matchmakingStore.getOnlineUserCount();
  io.emit('presence:count', { onlineUsers });
}

export function registerSocketHandlers(io: Server, socket: Socket): void {
  const user = socket.data.user as SocketUser;
  const userRoom = `user:${user.id}`;
  socket.join(userRoom);

  const emitToUser = (targetUserId: string, event: string, payload: unknown) => {
    io.to(`user:${targetUserId}`).emit(event, payload);
  };

  // Mark user online and track session
  void (async () => {
    await matchmakingStore.setUserOnline(user.id, socket.id);
    await UserSession.create({
      userId: user.id,
      socketId: socket.id,
      deviceInfo: String(socket.handshake.headers['user-agent'] ?? '').slice(0, 200),
      ipAddress: socket.handshake.address,
      isActive: true,
    });
    const onlineUsers = await matchmakingStore.getOnlineUserCount();
    io.emit('user:online', { onlineUsers });
    io.emit('presence:count', { onlineUsers });

    // Cancel pending reconnect timer if user returned within grace period
    const pendingKey = `${user.id}`;
    const existingTimer = reconnectTimers.get(pendingKey);
    if (existingTimer) {
      clearTimeout(existingTimer);
      reconnectTimers.delete(pendingKey);
      const activeMatch = matchmakingStore.getSessionByUser(user.id);
      if (activeMatch) {
        socket.join(`session:${activeMatch.sessionId}`);
        const ctx = getPartner(activeMatch.sessionId, user.id);
        if (ctx) {
          ctx.self.socketId = socket.id;
          ctx.self.disconnectedAt = undefined;
          emitToUser(ctx.partner.userId, 'call:reconnect', {
            sessionId: activeMatch.sessionId,
            status: 'partner_reconnected',
          });
        }
      }
    }
  })();

  // Presence query
  socket.on('presence:get', async (ack?: (res: unknown) => void) => {
    const onlineUsers = await matchmakingStore.getOnlineUserCount();
    if (typeof ack === 'function') ack({ onlineUsers });
  });

  // Matchmaking: join queue
  socket.on('match:join', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
    if (!limiter.allow(`${user.id}:match:join`, 12, 30_000)) {
      socket.emit('match:error', { code: 'RATE_LIMITED', message: 'Please slow down matchmaking requests.' });
      if (typeof ack === 'function') ack({ ok: false, code: 'RATE_LIMITED' });
      return;
    }

    const parsed = matchJoinSchema.safeParse(rawPayload);
    if (!parsed.success) {
      socket.emit('match:error', { code: 'INVALID_PAYLOAD', message: 'Invalid matchmaking options.' });
      if (typeof ack === 'function') ack({ ok: false, code: 'INVALID_PAYLOAD' });
      return;
    }

    const result = await joinMatchmaking({
      userId: user.id,
      socketId: socket.id,
      mode: parsed.data.mode,
      preference: parsed.data.preference,
      gender: user.gender,
      country: parsed.data.country || user.country || 'IN',
      language: parsed.data.language || user.language || 'en',
      showCountry: true,
      joinedAt: Date.now(),
    });

    if (result.status === 'error') {
      socket.emit('match:error', {
        code: result.code,
        message: result.message,
        entitlements: result.entitlements,
      });
      if (typeof ack === 'function') ack({ ok: false, code: result.code, message: result.message });
      return;
    }

    if (result.status === 'searching') {
      const onlineUsers = await matchmakingStore.getOnlineUserCount();
      socket.emit('match:searching', {
        mode: parsed.data.mode,
        preference: parsed.data.preference,
        onlineUsers,
      });
      if (typeof ack === 'function') ack({ ok: true, status: 'searching' });
      return;
    }

    // Matched!
    const match = result.match!;
    const room = `session:${match.sessionId}`;
    io.in(`user:${match.userA.userId}`).socketsJoin(room);
    io.in(`user:${match.userB.userId}`).socketsJoin(room);

    emitToUser(match.userA.userId, 'match:found', {
      sessionId: match.sessionId,
      mode: match.mode,
      preference: match.userA.preference,
      partner: {
        alias: 'Stranger',
        country: match.userB.showCountry ? match.userB.country : 'Hidden',
        language: match.userB.language,
        isOnline: true,
      },
      isInitiator: true,
      ...(result.trialA ? { trial: result.trialA } : {}),
    });

    emitToUser(match.userB.userId, 'match:found', {
      sessionId: match.sessionId,
      mode: match.mode,
      preference: match.userB.preference,
      partner: {
        alias: 'Stranger',
        country: match.userA.showCountry ? match.userA.country : 'Hidden',
        language: match.userA.language,
        isOnline: true,
      },
      isInitiator: false,
      ...(result.trialB ? { trial: result.trialB } : {}),
    });

    if (typeof ack === 'function') {
      ack({ ok: true, status: 'matched', sessionId: match.sessionId });
    }
  });

  socket.on('match:cancel', async (ack?: (res: unknown) => void) => {
    await matchmakingStore.dequeue(user.id);
    if (typeof ack === 'function') ack({ ok: true });
  });

  const handleLeaveSession = async (sessionId: string | undefined, reason: string) => {
    const targetSessionId = sessionId || matchmakingStore.getSessionByUser(user.id)?.sessionId;
    if (!targetSessionId) return;
    const ctx = getPartner(targetSessionId, user.id);
    if (!ctx) return;

    await endActiveMatch(targetSessionId, reason);
    const room = `session:${targetSessionId}`;
    io.to(room).emit('match:ended', {
      sessionId: targetSessionId,
      reason,
      endedBy: user.id,
    });
    io.in(room).socketsLeave(room);
  };

  socket.on('match:leave', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    await matchmakingStore.dequeue(user.id);
    await handleLeaveSession(parsed.success ? parsed.data.sessionId : undefined, 'left');
    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('match:next', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
    const parsed = matchJoinSchema
      .extend({ sessionId: z.string().optional() })
      .safeParse(rawPayload);
    if (!parsed.success) {
      if (typeof ack === 'function') ack({ ok: false, code: 'INVALID_PAYLOAD' });
      return;
    }

    await handleLeaveSession(parsed.data.sessionId, 'next');

    const result = await joinMatchmaking({
      userId: user.id,
      socketId: socket.id,
      mode: parsed.data.mode,
      preference: parsed.data.preference,
      gender: user.gender,
      country: parsed.data.country || user.country || 'IN',
      language: parsed.data.language || user.language || 'en',
      showCountry: true,
      joinedAt: Date.now(),
    });

    if (result.status === 'error') {
      socket.emit('match:error', {
        code: result.code,
        message: result.message,
        entitlements: result.entitlements,
      });
      if (typeof ack === 'function') ack({ ok: false, code: result.code, message: result.message });
      return;
    }

    if (result.status === 'searching') {
      const onlineUsers = await matchmakingStore.getOnlineUserCount();
      socket.emit('match:searching', {
        mode: parsed.data.mode,
        preference: parsed.data.preference,
        onlineUsers,
      });
      if (typeof ack === 'function') ack({ ok: true, status: 'searching' });
      return;
    }

    const match = result.match!;
    const room = `session:${match.sessionId}`;
    io.in(`user:${match.userA.userId}`).socketsJoin(room);
    io.in(`user:${match.userB.userId}`).socketsJoin(room);

    emitToUser(match.userA.userId, 'match:found', {
      sessionId: match.sessionId,
      mode: match.mode,
      preference: match.userA.preference,
      partner: {
        alias: 'Stranger',
        country: match.userB.showCountry ? match.userB.country : 'Hidden',
        language: match.userB.language,
        isOnline: true,
      },
      isInitiator: true,
      ...(result.trialA ? { trial: result.trialA } : {}),
    });

    emitToUser(match.userB.userId, 'match:found', {
      sessionId: match.sessionId,
      mode: match.mode,
      preference: match.userB.preference,
      partner: {
        alias: 'Stranger',
        country: match.userA.showCountry ? match.userA.country : 'Hidden',
        language: match.userA.language,
        isOnline: true,
      },
      isInitiator: false,
      ...(result.trialB ? { trial: result.trialB } : {}),
    });

    if (typeof ack === 'function') ack({ ok: true, status: 'matched', sessionId: match.sessionId });
  });

  // Real-time text chat
  socket.on('chat:message', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
    if (!limiter.allow(`${user.id}:chat:msg`, 20, 10_000)) {
      if (typeof ack === 'function') ack({ ok: false, code: 'FLOOD_LIMIT', message: 'Sending messages too fast.' });
      return;
    }

    const parsed = chatMessageSchema.safeParse(rawPayload);
    if (!parsed.success) {
      if (typeof ack === 'function') ack({ ok: false, code: 'INVALID_MESSAGE' });
      return;
    }

    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) {
      if (typeof ack === 'function') ack({ ok: false, code: 'NOT_IN_SESSION' });
      return;
    }

    const settings = await AppSettings.findOne({ key: 'global' })
      .select('maxMessageLength storeMessagesForModeration messageRetentionDays')
      .lean();
    const maxLen = settings?.maxMessageLength ?? 800;
    const clean = sanitizeText(parsed.data.content, maxLen);
    if (!clean) {
      if (typeof ack === 'function') ack({ ok: false, code: 'EMPTY_MESSAGE' });
      return;
    }

    // Hook into moderation provider (honest no-op if unconfigured)
    await getModerationProvider().checkText(clean);

    const timestamp = new Date().toISOString();
    const msgPayload = {
      sessionId: parsed.data.sessionId,
      clientMessageId: parsed.data.clientMessageId,
      content: clean,
      sender: 'stranger',
      timestamp,
    };

    emitToUser(ctx.partner.userId, 'chat:message', msgPayload);

    // Update lightweight counter only; store message text only if explicitly enabled
    await ChatSession.findOneAndUpdate(
      { sessionId: parsed.data.sessionId },
      { $inc: { messageCount: 1 } }
    );
    if (settings?.storeMessagesForModeration) {
      const days = settings.messageRetentionDays ?? 7;
      await Message.create({
        sessionId: parsed.data.sessionId,
        senderId: user.id,
        clientMessageId: parsed.data.clientMessageId,
        content: clean,
        expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
      }).catch(() => undefined);
    }

    if (typeof ack === 'function') ack({ ok: true, timestamp, clientMessageId: parsed.data.clientMessageId });
  });

  socket.on('chat:typing', (rawPayload: unknown) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'chat:typing', { sessionId: parsed.data.sessionId });
  });

  socket.on('chat:stop-typing', (rawPayload: unknown) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'chat:stop-typing', { sessionId: parsed.data.sessionId });
  });

  socket.on('chat:delivered', (rawPayload: unknown) => {
    const parsed = z
      .object({ sessionId: z.string(), clientMessageId: z.string() })
      .safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'chat:delivered', {
      sessionId: parsed.data.sessionId,
      clientMessageId: parsed.data.clientMessageId,
    });
  });

  // Video call upgrade & WebRTC signaling
  socket.on('video:request', async (rawPayload: unknown) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'video:request', { sessionId: parsed.data.sessionId });
  });

  socket.on('video:accept', async (rawPayload: unknown) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    ctx.match.mode = 'video';
    await ChatSession.findOneAndUpdate(
      { sessionId: parsed.data.sessionId },
      { $set: { hadVideoCall: true } }
    );
    emitToUser(ctx.partner.userId, 'video:accept', {
      sessionId: parsed.data.sessionId,
      isInitiator: true,
    });
    emitToUser(user.id, 'video:accept', {
      sessionId: parsed.data.sessionId,
      isInitiator: false,
    });
  });

  socket.on('video:reject', (rawPayload: unknown) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'video:reject', { sessionId: parsed.data.sessionId });
  });

  socket.on('webrtc:ready', (rawPayload: unknown) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'webrtc:ready', {
      sessionId: parsed.data.sessionId,
    });
  });

  socket.on('webrtc:offer', (rawPayload: unknown) => {
    const parsed = signalSchema.safeParse(rawPayload);
    if (!parsed.success || !parsed.data.sdp) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'webrtc:offer', {
      sessionId: parsed.data.sessionId,
      sdp: parsed.data.sdp,
    });
  });

  socket.on('webrtc:answer', (rawPayload: unknown) => {
    const parsed = signalSchema.safeParse(rawPayload);
    if (!parsed.success || !parsed.data.sdp) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'webrtc:answer', {
      sessionId: parsed.data.sessionId,
      sdp: parsed.data.sdp,
    });
  });

  socket.on('webrtc:ice-candidate', (rawPayload: unknown) => {
    const parsed = signalSchema.safeParse(rawPayload);
    if (!parsed.success || !parsed.data.candidate) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'webrtc:ice-candidate', {
      sessionId: parsed.data.sessionId,
      candidate: parsed.data.candidate,
    });
  });

  socket.on('call:end', async (rawPayload: unknown) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) return;
    const ctx = getPartner(parsed.data.sessionId, user.id);
    if (!ctx) return;
    emitToUser(ctx.partner.userId, 'call:end', { sessionId: parsed.data.sessionId });
  });

  // Safety: in-session report & block
  socket.on('user:report', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
    const parsed = reportEventSchema.safeParse(rawPayload);
    if (!parsed.success) {
      if (typeof ack === 'function') ack({ ok: false, code: 'INVALID_REPORT' });
      return;
    }
    const ctx = getPartner(parsed.data.sessionId, user.id);
    let reportedUserId = ctx?.partner.userId;
    if (!reportedUserId) {
      const dbSession = await ChatSession.findOne({ sessionId: parsed.data.sessionId }).lean();
      reportedUserId = dbSession?.participantIds
        .map((id) => id.toString())
        .find((id) => id !== user.id);
    }
    if (!reportedUserId) {
      if (typeof ack === 'function') ack({ ok: false, code: 'PARTNER_NOT_FOUND' });
      return;
    }

    await Report.create({
      reporterId: user.id,
      reportedUserId,
      sessionId: parsed.data.sessionId,
      reason: parsed.data.reason,
      description: sanitizeText(parsed.data.description, 1000),
    });

    if (typeof ack === 'function') ack({ ok: true });
  });

  socket.on('user:block', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
    const parsed = sessionOnlySchema.safeParse(rawPayload);
    if (!parsed.success) {
      if (typeof ack === 'function') ack({ ok: false });
      return;
    }
    const ctx = getPartner(parsed.data.sessionId, user.id);
    let blockedUserId = ctx?.partner.userId;
    if (!blockedUserId) {
      const dbSession = await ChatSession.findOne({ sessionId: parsed.data.sessionId }).lean();
      blockedUserId = dbSession?.participantIds
        .map((id) => id.toString())
        .find((id) => id !== user.id);
    }
    if (blockedUserId) {
      await BlockedUser.findOneAndUpdate(
        { blockerId: user.id, blockedUserId },
        { $setOnInsert: { blockerId: user.id, blockedUserId } },
        { upsert: true }
      );
    }
    await handleLeaveSession(parsed.data.sessionId, 'blocked');
    if (typeof ack === 'function') ack({ ok: true });
  });

  // Disconnect handling with reconnect grace period
  socket.on('disconnect', async () => {
    limiter.clearPrefix(`${user.id}:`);
    await UserSession.findOneAndUpdate(
      { socketId: socket.id },
      { $set: { isActive: false, disconnectedAt: new Date() } }
    );

    const wentFullyOffline = await matchmakingStore.setUserOffline(user.id, socket.id);
    if (wentFullyOffline) {
      await matchmakingStore.dequeue(user.id);

      const activeMatch = matchmakingStore.getSessionByUser(user.id);
      if (activeMatch) {
        const ctx = getPartner(activeMatch.sessionId, user.id);
        if (ctx) {
          ctx.self.disconnectedAt = Date.now();
          emitToUser(ctx.partner.userId, 'call:reconnect', {
            sessionId: activeMatch.sessionId,
            status: 'partner_reconnecting',
          });

          const settings = await AppSettings.findOne({ key: 'global' })
            .select('reconnectGraceSeconds')
            .lean();
          const graceMs = (settings?.reconnectGraceSeconds ?? 20) * 1000;

          const timer = setTimeout(() => {
            reconnectTimers.delete(user.id);
            void endActiveMatch(activeMatch.sessionId, 'disconnected').then((ended) => {
              if (ended) {
                io.to(`session:${activeMatch.sessionId}`).emit('match:ended', {
                  sessionId: activeMatch.sessionId,
                  reason: 'partner_disconnected',
                });
                io.in(`session:${activeMatch.sessionId}`).socketsLeave(
                  `session:${activeMatch.sessionId}`
                );
              }
            });
          }, graceMs);
          reconnectTimers.set(user.id, timer);
        }
      }
    }

    await broadcastOnlineCount(io).catch((err) => logger.warn({ err }, 'Presence broadcast failed'));
  });
}
