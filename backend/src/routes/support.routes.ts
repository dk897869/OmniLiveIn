import { Router } from 'express';
import { SupportTicket } from '../models/SupportTicket.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { createSupportTicketSchema } from '../validators/safety.validator.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

// Public contact / support submission (optionally attaches authenticated userId)
router.post(
  '/tickets',
  validate({ body: createSupportTicketSchema }),
  asyncHandler(async (req, res) => {
    const ticket = await SupportTicket.create({
      ...req.body,
      userId: req.user?.id,
    });
    sendSuccess(
      res,
      { id: ticket._id.toString(), status: ticket.status },
      'Support ticket received. We will respond via email.',
      201
    );
  })
);

router.get(
  '/tickets/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const tickets = await SupportTicket.find({
      $or: [{ userId: req.user!.id }, { email: req.user!.email }],
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    sendSuccess(res, tickets);
  })
);

export default router;
