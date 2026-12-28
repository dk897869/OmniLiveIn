import { Router } from 'express';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { AppSettings } from '../models/AppSettings.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [plans, settings] = await Promise.all([
      SubscriptionPlan.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
      AppSettings.findOne({ key: 'global' }).select('freeGenderFilterMatches').lean(),
    ]);
    sendSuccess(res, {
      plans: plans.map((p) => ({
        id: p._id.toString(),
        slug: p.slug,
        name: p.name,
        description: p.description,
        priceInr: p.priceInr,
        amountPaise: p.amountPaise,
        currency: p.currency,
        durationType: p.durationType,
        durationValue: p.durationValue,
        durationLabel: p.durationLabel,
        recommended: p.recommended,
        features: p.features,
        allowsGenderFilter: p.allowsGenderFilter,
      })),
      freeGenderFilterMatches: settings?.freeGenderFilterMatches ?? 2,
    });
  })
);

export default router;
