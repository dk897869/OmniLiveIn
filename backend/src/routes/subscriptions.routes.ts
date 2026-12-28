import { Router } from 'express';
import { Subscription } from '../models/Subscription.js';
import { authenticate } from '../middlewares/auth.js';
import { getTrialStatus } from '../services/subscription.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.use(authenticate);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const status = await getTrialStatus(req.user!.id);
    const history = await Subscription.find({ userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    sendSuccess(res, {
      ...status,
      history: history.map((s) => ({
        id: s._id.toString(),
        planSlug: s.planSlug,
        planName: s.planName,
        status: s.status,
        amountInr: s.amountPaise / 100,
        currency: s.currency,
        startDate: s.startDate,
        endDate: s.endDate,
        autoRenew: s.autoRenew,
      })),
    });
  })
);

export default router;
