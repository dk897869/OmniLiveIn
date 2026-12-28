import http from 'http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDB, disconnectDB } from './config/db.js';
import { closeRedis, initRedis } from './config/redis.js';
import { seedDefaults } from './services/seed.service.js';
import { createApp } from './app.js';
import { createSocketServer } from './sockets/index.js';
import {
  startSubscriptionExpiryJob,
  stopSubscriptionExpiryJob,
} from './jobs/subscriptionExpiry.job.js';

async function bootstrap() {
  await connectDB();
  await seedDefaults();
  const redisClients = await initRedis();

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = createSocketServer(httpServer, {
    pub: redisClients.pub,
    sub: redisClients.sub,
  });

  startSubscriptionExpiryJob();

  httpServer.listen(env.PORT, () => {
    logger.info(`OmniLiveIn backend listening on http://localhost:${env.PORT}`);
    logger.info(`OpenAPI docs available at http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    stopSubscriptionExpiryJob();
    io.close();
    httpServer.close(async () => {
      await closeRedis();
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Fatal error during backend startup');
  process.exit(1);
});
