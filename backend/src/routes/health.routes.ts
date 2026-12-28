import { Router } from 'express';
import { isDBReady } from '../config/db.js';
import { isRedisReady } from '../config/redis.js';
import { hasRazorpay, hasSmtp, hasTurn } from '../config/env.js';
import { AppSettings } from '../models/AppSettings.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get('/', async (_req, res) => {
  const dbReady = isDBReady();
  let maintenanceMode = false;
  if (dbReady) {
    const s = await AppSettings.findOne({ key: 'global' }).select('maintenanceMode').lean();
    maintenanceMode = Boolean(s?.maintenanceMode);
  }
  sendSuccess(
    res,
    {
      status: dbReady ? 'ok' : 'degraded',
      uptimeSeconds: Math.round(process.uptime()),
      services: {
        mongodb: dbReady ? 'connected' : 'disconnected',
        redis: isRedisReady() ? 'connected' : 'fallback',
        razorpayConfigured: hasRazorpay,
        smtpConfigured: hasSmtp,
        turnConfigured: hasTurn,
      },
      maintenanceMode,
      timestamp: new Date().toISOString(),
    },
    'Health check',
    dbReady ? 200 : 503
  );
});

export default router;
