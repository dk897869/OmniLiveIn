import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { matchmakingEligibilitySchema } from '../validators/safety.validator.js';
import { checkMatchmakingEligibility } from '../services/subscription.service.js';
import { matchmakingStore } from '../matchmaking/store.js';
import { generateIceServers } from '../utils/turn.js';
import { AppSettings } from '../models/AppSettings.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get(
  '/online-count',
  asyncHandler(async (_req, res) => {
    const onlineUsers = await matchmakingStore.getOnlineUserCount();
    sendSuccess(res, { onlineUsers });
  })
);

router.use(authenticate);

router.post(
  '/check-eligibility',
  validate({ body: matchmakingEligibilitySchema }),
  asyncHandler(async (req, res) => {
    const { preference } = req.body;
    const result = await checkMatchmakingEligibility(req.user!.id, preference);
    const settings = await AppSettings.findOne({ key: 'global' })
      .select('matchmakingTimeoutSeconds allowVideoCalls')
      .lean();
    sendSuccess(res, {
      ...result,
      timeoutSeconds: settings?.matchmakingTimeoutSeconds ?? 45,
      allowVideoCalls: settings?.allowVideoCalls ?? true,
    });
  })
);

router.get(
  '/ice-servers',
  asyncHandler(async (req, res) => {
    const config = generateIceServers(req.user!.id);
    sendSuccess(res, config, 'Short-lived ICE server configuration generated');
  })
);

export default router;
