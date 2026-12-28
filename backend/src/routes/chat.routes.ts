import { Router } from 'express';
import { ChatSession } from '../models/ChatSession.js';
import { authenticate } from '../middlewares/auth.js';
import { AppSettings } from '../models/AppSettings.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.use(authenticate);

router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const mode = req.query.mode as string | undefined;
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));

    const filter: Record<string, unknown> = { participantIds: userId };
    if (mode === 'text' || mode === 'video') {
      filter.mode = mode;
    }

    const [sessions, total] = await Promise.all([
      ChatSession.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('sessionId mode status startedAt endedAt durationSeconds hadVideoCall messageCount participants endReason')
        .lean(),
      ChatSession.countDocuments(filter),
    ]);

    const items = sessions.map((s) => {
      const self = s.participants.find((p) => p.userId.toString() === userId);
      const partner = s.participants.find((p) => p.userId.toString() !== userId);
      return {
        sessionId: s.sessionId,
        mode: s.mode,
        preference: self?.preference ?? 'random',
        partnerAlias: 'Stranger',
        partnerCountry: partner?.country ?? 'Unknown',
        status: s.status,
        endReason: s.endReason,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        durationSeconds: s.durationSeconds,
        hadVideoCall: s.hadVideoCall,
        messageCount: s.messageCount,
      };
    });

    sendSuccess(res, items, 'Session history retrieved', 200, {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    });
  })
);

router.get(
  '/retention-policy',
  asyncHandler(async (_req, res) => {
    const settings = await AppSettings.findOne({ key: 'global' })
      .select('storeMessagesForModeration messageRetentionDays maxMessageLength')
      .lean();
    sendSuccess(res, {
      messagesStoredPermanently: false,
      storeMessagesForModeration: settings?.storeMessagesForModeration ?? false,
      messageRetentionDays: settings?.messageRetentionDays ?? 7,
      maxMessageLength: settings?.maxMessageLength ?? 800,
    });
  })
);

export default router;
