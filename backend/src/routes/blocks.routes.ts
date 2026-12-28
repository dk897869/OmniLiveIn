import { Router } from 'express';
import { BlockedUser } from '../models/BlockedUser.js';
import { ChatSession } from '../models/ChatSession.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { blockUserSchema } from '../validators/safety.validator.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const blocks = await BlockedUser.find({ blockerId: req.user!.id })
      .sort({ createdAt: -1 })
      .populate('blockedUserId', 'username country')
      .lean();

    sendSuccess(
      res,
      blocks.map((b) => {
        const target = b.blockedUserId as unknown as {
          _id?: { toString(): string };
          username?: string;
          country?: string;
        };
        return {
          id: b._id.toString(),
          blockedUserId: target?._id?.toString() ?? '',
          label: target?.username ? `@${target.username}` : 'Blocked user',
          reason: b.reason || '',
          createdAt: b.createdAt,
        };
      })
    );
  })
);

router.post(
  '/',
  validate({ body: blockUserSchema }),
  asyncHandler(async (req, res) => {
    let blockedUserId = req.body.blockedUserId;
    if (!blockedUserId && req.body.sessionId) {
      const session = await ChatSession.findOne({ sessionId: req.body.sessionId }).lean();
      blockedUserId = session?.participantIds
        .map((id) => id.toString())
        .find((id) => id !== req.user!.id);
    }

    if (!blockedUserId) {
      throw new AppError('Could not identify user to block', 400, 'USER_REQUIRED');
    }
    if (blockedUserId === req.user!.id) {
      throw new AppError('You cannot block yourself', 400, 'CANNOT_BLOCK_SELF');
    }

    await BlockedUser.findOneAndUpdate(
      { blockerId: req.user!.id, blockedUserId },
      { $setOnInsert: { blockerId: req.user!.id, blockedUserId, reason: req.body.reason } },
      { upsert: true, new: true }
    );

    sendSuccess(res, null, 'User blocked. You will not be matched again.', 201);
  })
);

router.delete(
  '/:blockedUserId',
  asyncHandler(async (req, res) => {
    await BlockedUser.findOneAndDelete({
      blockerId: req.user!.id,
      blockedUserId: req.params.blockedUserId,
    });
    sendSuccess(res, null, 'User unblocked');
  })
);

export default router;
