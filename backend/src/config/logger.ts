import { createRequire } from 'node:module';
import pino from 'pino';
import { isProd, isTest } from './env.js';

const require = createRequire(import.meta.url);

function resolvePrettyTransport() {
  if (isProd || isTest) return undefined;
  try {
    const target = require.resolve('pino-pretty');
    return {
      target,
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    };
  } catch {
    return undefined;
  }
}

export const logger = pino({
  level: isTest ? 'silent' : isProd ? 'info' : 'debug',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.refreshToken',
      '*.accessToken',
      '*.secret',
      '*.RAZORPAY_KEY_SECRET',
      '*.RAZORPAY_WEBHOOK_SECRET',
      '*.TURN_SHARED_SECRET',
    ],
    censor: '[REDACTED]',
  },
  transport: resolvePrettyTransport(),
});
