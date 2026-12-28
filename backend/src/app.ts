import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import path from 'path';
import { env, isOriginAllowed, isTest } from './config/env.js';
import { logger } from './config/logger.js';
import { openApiSpec } from './config/openapi.js';
import { globalLimiter } from './middlewares/rateLimiter.js';
import { sanitizeRequest } from './middlewares/sanitize.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { AppError } from './utils/AppError.js';
import apiRouter from './routes/index.js';

export function createApp() {
  const app = express();

  if (env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (isOriginAllowed(origin)) {
          cb(null, true);
          return;
        }
        cb(new AppError('CORS origin not allowed', 403, 'CORS_ORIGIN_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Razorpay-Signature', 'X-Razorpay-Event-Id'],
    })
  );

  app.use(compression());
  app.use(cookieParser());

  // Preserve raw request body specifically for Razorpay webhook HMAC verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        const expressReq = req as express.Request;
        if (expressReq.originalUrl.startsWith('/api/v1/payments/webhook')) {
          expressReq.rawBody = Buffer.from(buf);
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use(sanitizeRequest);

  if (!isTest) {
    app.use(
      pinoHttp({
        logger,
        autoLogging: {
          ignore: (req) => req.url === '/api/v1/health',
        },
      })
    );
  }

  app.use('/api/v1', globalLimiter, apiRouter);

  // Serve uploaded avatars statically with nosniff
  app.use(
    '/uploads',
    express.static(path.resolve(process.cwd(), 'uploads'), {
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // OpenAPI Swagger Docs
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiSpec);
  });

  app.get('/', (_req, res) => {
    res.json({
      name: 'OmniLiveIn API',
      version: '1.0.0',
      docs: '/api/docs',
      health: '/api/v1/health',
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
