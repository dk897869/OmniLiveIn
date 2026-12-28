import { Router } from 'express';
import { Report } from '../models/Report.js';
import { ChatSession } from '../models/ChatSession.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { appealReportSchema, createReportSchema } from '../validators/safety.validator.js';
import { getModerationStatus } from '../services/moderation.service.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get('/moderation-status', (_req, res) => {
  sendSuccess(res, getModerationStatus());
});

router.use(authenticate);

router.post(
  '/',
  validate({ body: createReportSchema }),
  asyncHandler(async (req, res) => {
    let reportedUserId = req.body.reportedUserId;
    if (!reportedUserId && req.body.sessionId) {
      const session = await ChatSession.findOne({ sessionId: req.body.sessionId }).lean();
      reportedUserId = session?.participantIds
        .map((id) => id.toString())
        .find((id) => id !== req.user!.id);
    }

    if (!reportedUserId) {
      throw new AppError('Could not identify the user to report', 400, 'REPORTED_USER_REQUIRED');
    }
    if (reportedUserId === req.user!.id) {
      throw new AppError('You cannot report yourself', 400, 'CANNOT_REPORT_SELF');
    }

    const report = await Report.create({
      reporterId: req.user!.id,
      reportedUserId,
      sessionId: req.body.sessionId,
      reason: req.body.reason,
      description: req.body.description,
    });

    sendSuccess(
      res,
      { id: report._id.toString(), status: report.status },
      'Report submitted. Our safety team will review it.',
      201
    );
  })
);

router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const reports = await Report.find({ reporterId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(30)
      .select('reason status actionTaken createdAt sessionId')
      .lean();
    sendSuccess(res, reports);
  })
);

router.post(
  '/:id/appeal',
  validate({ body: appealReportSchema }),
  asyncHandler(async (req, res) => {
    const report = await Report.findOneAndUpdate(
      { _id: req.params.id, reportedUserId: req.user!.id },
      { $set: { appealText: req.body.appealText, appealStatus: 'pending' } },
      { new: true }
    );
    if (!report) throw new AppError('Report record not found', 404, 'NOT_FOUND');
    sendSuccess(res, { id: report._id.toString(), appealStatus: report.appealStatus }, 'Appeal submitted');
  })
);

export default router;
