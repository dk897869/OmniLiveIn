import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  applyReferralCode,
  claimDailyCheckIn,
  claimTaskReward,
  getCoinSummary,
  redeemExtraGenderFilterMatch,
  redeemSubscriptionWithCoins,
} from '../services/coins.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();
router.use(authenticate);

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const summary = await getCoinSummary(req.user!.id);
    sendSuccess(res, summary, 'Coin wallet summary');
  })
);

router.post(
  '/check-in',
  asyncHandler(async (req, res) => {
    const result = await claimDailyCheckIn(req.user!.id);
    sendSuccess(res, result, `Day ${result.day} check-in claimed: +${result.rewardCoins} coins!`);
  })
);

router.post(
  '/apply-referral',
  validate({
    body: z.object({
      code: z.string().trim().min(4).max(20),
    }),
  }),
  asyncHandler(async (req, res) => {
    const result = await applyReferralCode(req.user!.id, req.body.code);
    sendSuccess(res, result, 'Referral code applied! Your friend earned +50 coins.');
  })
);

router.post(
  '/tasks/:taskId/claim',
  asyncHandler(async (req, res) => {
    const result = await claimTaskReward(req.user!.id, String(req.params.taskId));
    sendSuccess(res, result, `Earned +${result.coinsEarned} coins!`);
  })
);

router.post(
  '/unlock-gender-filter',
  asyncHandler(async (req, res) => {
    const result = await redeemExtraGenderFilterMatch(req.user!.id);
    sendSuccess(res, result, 'Unlocked 1 extra gender-filter match credit!');
  })
);

router.post(
  '/redeem-subscription',
  validate({
    body: z.object({
      planSlug: z.enum(['weekly', 'monthly', 'quarterly']),
    }),
  }),
  asyncHandler(async (req, res) => {
    const result = await redeemSubscriptionWithCoins(req.user!.id, req.body.planSlug);
    sendSuccess(res, result, `${result.subscription.planName} activated using coins!`, 201);
  })
);

export default router;
