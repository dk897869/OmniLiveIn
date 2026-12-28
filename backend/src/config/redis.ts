import { Redis } from 'ioredis';
import { env, hasRedis } from './env.js';
import { logger } from './logger.js';

let redisClient: Redis | null = null;
let pubClient: Redis | null = null;
let subClient: Redis | null = null;

export async function initRedis(): Promise<{
  client: Redis | null;
  pub: Redis | null;
  sub: Redis | null;
}> {
  if (!hasRedis) {
    logger.warn(
      'REDIS_URL is not configured. Using in-memory matchmaking store & single-node Socket.IO adapter for local development.'
    );
    return { client: null, pub: null, sub: null };
  }

  try {
    const options = {
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => Math.min(times * 200, 3000),
      lazyConnect: true,
    };

    redisClient = new Redis(env.REDIS_URL, options);
    pubClient = new Redis(env.REDIS_URL, options);
    subClient = new Redis(env.REDIS_URL, options);

    redisClient.on('error', (err: Error) => logger.error({ err }, 'Redis client error'));
    pubClient.on('error', (err: Error) => logger.error({ err }, 'Redis pub error'));
    subClient.on('error', (err: Error) => logger.error({ err }, 'Redis sub error'));

    await Promise.all([redisClient.connect(), pubClient.connect(), subClient.connect()]);
    logger.info('Redis connected (matchmaking + Socket.IO adapter ready)');
    return { client: redisClient, pub: pubClient, sub: subClient };
  } catch (err) {
    logger.error({ err }, 'Failed to connect to Redis; falling back to in-memory store');
    await closeRedis();
    return { client: null, pub: null, sub: null };
  }
}

export function getRedisClient(): Redis | null {
  return redisClient;
}

export async function closeRedis(): Promise<void> {
  const clients = [redisClient, pubClient, subClient].filter(Boolean) as Redis[];
  await Promise.allSettled(
    clients.map(async (c) => {
      try {
        await c.quit();
      } catch {
        c.disconnect();
      }
    })
  );
  redisClient = null;
  pubClient = null;
  subClient = null;
}

export function isRedisReady(): boolean {
  return Boolean(redisClient && redisClient.status === 'ready');
}
