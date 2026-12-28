import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { applyReferralCode, getReferralSummary } from '../services/referrals.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.use(authenticate);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const summary = await getReferralSummary(req.user!.id);
    sendSuccess(res, summary, 'Referral summary retrieved');
  })
);

router.post(
  '/apply',
  validate({
    body: z.object({
      code: z.string().trim().min(4).max(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const result = await applyReferralCode(req.user!.id, req.body.code);
    sendSuccess(
      res,
      result,
      result.milestone3Unlocked
        ? 'Referral applied! Your friend unlocked the 5-minute bonus pass too!'
        : 'Referral applied! Your friend got 1 Male (1 min) & 1 Female (1 min) video call pass.'
    );
  })
);

export default router;
