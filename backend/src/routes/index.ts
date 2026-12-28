import { Router } from 'express';
import authRoutes from './auth.routes.js';
import profileRoutes from './profile.routes.js';
import usersRoutes from './users.routes.js';
import matchmakingRoutes from './matchmaking.routes.js';
import chatRoutes from './chat.routes.js';
import plansRoutes from './plans.routes.js';
import subscriptionsRoutes from './subscriptions.routes.js';
import paymentsRoutes from './payments.routes.js';
import reportsRoutes from './reports.routes.js';
import blocksRoutes from './blocks.routes.js';
import notificationsRoutes from './notifications.routes.js';
import supportRoutes from './support.routes.js';
import adminRoutes from './admin.routes.js';
import healthRoutes from './health.routes.js';
import referralsRoutes from './referrals.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/users', usersRoutes);
router.use('/matchmaking', matchmakingRoutes);
router.use('/chat', chatRoutes);
router.use('/plans', plansRoutes);
router.use('/subscriptions', subscriptionsRoutes);
router.use('/payments', paymentsRoutes);
router.use('/referrals', referralsRoutes);
router.use('/reports', reportsRoutes);
router.use('/blocks', blocksRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/support', supportRoutes);
router.use('/admin', adminRoutes);

export default router;
