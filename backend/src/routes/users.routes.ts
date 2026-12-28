import { Router } from 'express';
import { User } from '../models/User.js';
import { ChatSession } from '../models/ChatSession.js';
import { BlockedUser } from '../models/BlockedUser.js';
import { authenticate } from '../middlewares/auth.js';
import { getTrialStatus } from '../services/subscription.service.js';
import { matchmakingStore } from '../matchmaking/store.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.use(authenticate);

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const [entitlements, onlineUsers, recentSessions, blockedCount, user] = await Promise.all([
      getTrialStatus(userId),
      matchmakingStore.getOnlineUserCount(),
      ChatSession.find({ participantIds: userId })
        .sort({ createdAt: -1 })
        .limit(6)
        .select('sessionId mode status startedAt endedAt durationSeconds hadVideoCall participants')
        .lean(),
      BlockedUser.countDocuments({ blockerId: userId }),
      User.findById(userId).select('stats preferredMode preferredGender').lean(),
    ]);

    const activity = recentSessions.map((s) => {
      const self = s.participants.find((p) => p.userId.toString() === userId);
      return {
        sessionId: s.sessionId,
        mode: s.mode,
        preference: self?.preference ?? 'random',
        status: s.status,
        startedAt: s.startedAt,
        durationSeconds: s.durationSeconds,
        hadVideoCall: s.hadVideoCall,
      };
    });

    sendSuccess(res, {
      onlineUsers,
      entitlements,
      blockedCount,
      stats: user?.stats ?? { totalChats: 0, totalVideoCalls: 0, totalSeconds: 0 },
      preferences: {
        mode: user?.preferredMode ?? 'text',
        gender: user?.preferredGender ?? 'random',
      },
      recentSessions: activity,
    });
  })
);

export default router;
