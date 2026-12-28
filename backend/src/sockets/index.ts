import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import { isOriginAllowed } from '../config/env.js';
import { logger } from '../config/logger.js';
import { User } from '../models/User.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { registerNotificationEmitter } from '../services/notification.service.js';
import { registerSocketHandlers } from './handlers.js';
import type { SocketUser } from '../types/socket.js';

let ioInstance: Server | null = null;

export function createSocketServer(
  httpServer: HttpServer,
  redisClients?: { pub: Redis | null; sub: Redis | null }
): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, cb) => {
        if (isOriginAllowed(origin)) {
          cb(null, true);
          return;
        }
        cb(new Error('CORS origin not allowed'));
      },
      credentials: true,
    },
    pingTimeout: 20000,
    pingInterval: 10000,
    maxHttpBufferSize: 1e6,
  });

  if (redisClients?.pub && redisClients?.sub) {
    io.adapter(createAdapter(redisClients.pub, redisClients.sub));
    logger.info('Socket.IO Redis adapter attached for horizontal scaling');
  }

  // Authenticate every WebSocket connection with verified JWT access token
  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : typeof socket.handshake.headers.authorization === 'string' &&
              socket.handshake.headers.authorization.startsWith('Bearer ')
            ? socket.handshake.headers.authorization.slice(7)
            : '';

      if (!authToken) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const payload = verifyAccessToken(authToken);
      const user = await User.findById(payload.sub)
        .select('username fullName role gender country language avatarUrl status')
        .lean();

      if (!user || user.status !== 'active') {
        next(new Error('ACCOUNT_UNAVAILABLE'));
        return;
      }

      const socketUser: SocketUser = {
        id: user._id.toString(),
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        gender: user.gender,
        country: user.country || 'IN',
        language: user.language || 'en',
        avatarUrl: user.avatarUrl || '',
      };

      socket.data.user = socketUser;
      next();
    } catch {
      next(new Error('INVALID_TOKEN'));
    }
  });

  io.on('connection', (socket) => {
    registerSocketHandlers(io, socket);
  });

  // Wire server-side notification & subscription events to Socket.IO
  registerNotificationEmitter((userId, event, payload) => {
    io.to(`user:${userId}`).emit(event, payload);
  });

  ioInstance = io;
  return io;
}

export function getIO(): Server | null {
  return ioInstance;
}
