import { Router } from 'express';
import { AdminAuditLog } from '../models/AdminAuditLog.js';
import { AppSettings } from '../models/AppSettings.js';
import { ChatSession } from '../models/ChatSession.js';
import { Payment } from '../models/Payment.js';
import { Report } from '../models/Report.js';
import { Subscription } from '../models/Subscription.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { authenticate, requireRole } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  adminReplyTicketSchema,
  adminReviewReportSchema,
  adminUpdatePlanSchema,
  adminUpdateSettingsSchema,
  adminUserActionSchema,
} from '../validators/admin.validator.js';
import { matchmakingStore } from '../matchmaking/store.js';
import { getModerationStatus } from '../services/moderation.service.js';
import { isDBReady } from '../config/db.js';
import { isRedisReady } from '../config/redis.js';
import { hasRazorpay, hasSmtp, hasTurn } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { toCsv } from '../utils/csv.js';

const router = Router();

// All admin routes require authentication and staff role.
// NOTE: Admins NEVER have access to live video streams or private chat rooms.
router.use(authenticate, requireRole('admin', 'moderator', 'support'));

async function logAdminAction(
  req: Parameters<Parameters<typeof asyncHandler>[0]>[0],
  action: string,
  targetType: string,
  targetId?: string,
  metadata?: Record<string, unknown>
) {
  await AdminAuditLog.create({
    actorId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: req.user!.role,
    action,
    targetType,
    targetId,
    metadata,
    ipAddress: req.ip,
  });
}

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const [
      totalUsers,
      bannedUsers,
      activePremiumUsers,
      openReports,
      openTickets,
      onlineUsers,
      revenueAgg,
      dailySignups,
    ] = await Promise.all([
      User.countDocuments({ status: { $ne: 'deleted' } }),
      User.countDocuments({ status: 'banned' }),
      Subscription.countDocuments({ status: 'active', endDate: { $gt: now } }),
      Report.countDocuments({ status: { $in: ['open', 'reviewing'] } }),
      SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
      matchmakingStore.getOnlineUserCount(),
      Payment.aggregate([
        { $match: { status: 'captured' } },
        {
          $group: {
            _id: null,
            totalPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
      ]),
      User.aggregate([
        {
          $match: {
            createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const revenueByPlan = await Payment.aggregate([
      { $match: { status: 'captured' } },
      {
        $group: {
          _id: '$planSlug',
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
    ]);

    sendSuccess(res, {
      metrics: {
        totalUsers,
        onlineUsers,
        activeChatSessions: matchmakingStore.getActiveSessionCount(),
        activeVideoCalls: matchmakingStore.getActiveVideoSessionCount(),
        activePremiumUsers,
        totalRevenueInr: (revenueAgg[0]?.totalPaise ?? 0) / 100,
        capturedPayments: revenueAgg[0]?.count ?? 0,
        openReports,
        openTickets,
        bannedUsers,
      },
      revenueByPlan: revenueByPlan.map((r) => ({
        planSlug: r._id,
        revenueInr: r.totalPaise / 100,
        count: r.count,
      })),
      dailySignups: dailySignups.map((d) => ({ date: d._id, count: d.count })),
      health: {
        mongodb: isDBReady() ? 'connected' : 'disconnected',
        redis: isRedisReady() ? 'connected' : 'in_memory_fallback',
        razorpayConfigured: hasRazorpay,
        smtpConfigured: hasSmtp,
        turnConfigured: hasTurn,
        moderation: getModerationStatus(),
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const search = String(req.query.search ?? '').trim();
    const status = String(req.query.status ?? '').trim();
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));

    const filter: Record<string, unknown> = {};
    if (status && ['active', 'suspended', 'banned'].includes(status)) {
      filter.status = status;
    } else {
      filter.status = { $ne: 'deleted' };
    }
    if (search) {
      filter.$or = [
        { email: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } },
        { fullName: { $regex: search, $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('fullName username email role status gender country isEmailVerified stats createdAt suspendedUntil')
        .lean(),
      User.countDocuments(filter),
    ]);

    sendSuccess(
      res,
      users.map((u) => ({ id: u._id.toString(), ...u })),
      'Users fetched',
      200,
      { page, limit, total, pages: Math.ceil(total / limit) }
    );
  })
);

router.patch(
  '/users/:id/action',
  requireRole('admin', 'moderator'),
  validate({ body: adminUserActionSchema }),
  asyncHandler(async (req, res) => {
    const target = await User.findById(req.params.id);
    if (!target) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    const { action, reason, durationDays, role } = req.body;
    if (action === 'set_role') {
      if (req.user!.role !== 'admin') {
        throw new AppError('Only admins can change user roles', 403, 'FORBIDDEN');
      }
      if (!role) throw new AppError('Role is required', 400, 'ROLE_REQUIRED');
      target.role = role;
    } else if (action === 'suspend') {
      target.status = 'suspended';
      target.suspensionReason = reason || 'Policy violation';
      target.suspendedUntil = new Date(Date.now() + (durationDays ?? 7) * 24 * 60 * 60 * 1000);
      await RefreshToken.updateMany({ userId: target._id }, { $set: { isRevoked: true } });
    } else if (action === 'ban') {
      target.status = 'banned';
      target.suspensionReason = reason || 'Severe policy violation';
      await RefreshToken.updateMany({ userId: target._id }, { $set: { isRevoked: true } });
    } else if (action === 'unban') {
      target.status = 'active';
      target.suspendedUntil = undefined;
      target.suspensionReason = undefined;
    }

    await target.save();
    await logAdminAction(req, `user:${action}`, 'user', target._id.toString(), { reason, role });
    sendSuccess(res, { id: target._id.toString(), status: target.status, role: target.role }, 'User updated');
  })
);

router.get(
  '/reports',
  requireRole('admin', 'moderator'),
  asyncHandler(async (req, res) => {
    const status = String(req.query.status ?? '').trim();
    const filter = status ? { status } : {};
    const reports = await Report.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('reporterId', 'username email')
      .populate('reportedUserId', 'username email status')
      .lean();
    sendSuccess(res, reports);
  })
);

router.patch(
  '/reports/:id',
  requireRole('admin', 'moderator'),
  validate({ body: adminReviewReportSchema }),
  asyncHandler(async (req, res) => {
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          ...req.body,
          reviewedBy: req.user!.id,
        },
      },
      { new: true }
    );
    if (!report) throw new AppError('Report not found', 404, 'NOT_FOUND');

    if (req.body.actionTaken === 'banned') {
      await User.findByIdAndUpdate(report.reportedUserId, {
        $set: { status: 'banned', suspensionReason: report.reviewNotes || 'Report review ban' },
      });
    } else if (req.body.actionTaken === 'suspended') {
      await User.findByIdAndUpdate(report.reportedUserId, {
        $set: {
          status: 'suspended',
          suspendedUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          suspensionReason: report.reviewNotes || 'Report review suspension',
        },
      });
    }

    await logAdminAction(req, 'report:review', 'report', report._id.toString(), req.body);
    sendSuccess(res, report, 'Report updated');
  })
);

router.get(
  '/payments',
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const payments = await Payment.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('userId', 'username email')
      .lean();
    sendSuccess(
      res,
      payments.map((p) => ({
        id: p._id.toString(),
        invoiceNumber: p.invoiceNumber,
        user: p.userId,
        planSlug: p.planSlug,
        planName: p.planName,
        amountInr: p.amountPaise / 100,
        status: p.status,
        method: p.method || '—',
        razorpayOrderId: p.razorpayOrderId,
        razorpayPaymentId: p.razorpayPaymentId || '',
        createdAt: p.createdAt,
      }))
    );
  })
);

router.get(
  '/payments/export',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const payments = await Payment.find()
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('userId', 'email username')
      .lean();

    const csv = toCsv(
      ['Invoice', 'User Email', 'Plan', 'Amount (INR)', 'Status', 'Method', 'Order ID', 'Date'],
      payments.map((p) => {
        const u = p.userId as unknown as { email?: string };
        return [
          p.invoiceNumber,
          u?.email ?? '',
          p.planName,
          p.amountPaise / 100,
          p.status,
          p.method ?? '',
          p.razorpayOrderId,
          p.createdAt.toISOString(),
        ];
      })
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="omnilivein-payments.csv"');
    res.send(csv);
  })
);

router.get(
  '/subscriptions',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const subs = await Subscription.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('userId', 'username email')
      .lean();
    sendSuccess(res, subs);
  })
);

router.get(
  '/plans',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const plans = await SubscriptionPlan.find().sort({ sortOrder: 1 }).lean();
    sendSuccess(res, plans);
  })
);

router.patch(
  '/plans/:id',
  requireRole('admin'),
  validate({ body: adminUpdatePlanSchema }),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = { ...req.body };
    if (req.body.priceInr !== undefined) {
      update.amountPaise = Math.round(req.body.priceInr * 100);
    }
    const plan = await SubscriptionPlan.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true }
    );
    if (!plan) throw new AppError('Plan not found', 404, 'NOT_FOUND');
    await logAdminAction(req, 'plan:update', 'plan', plan._id.toString(), req.body);
    sendSuccess(res, plan, 'Plan updated');
  })
);

router.get(
  '/tickets',
  asyncHandler(async (_req, res) => {
    const tickets = await SupportTicket.find().sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(res, tickets);
  })
);

router.patch(
  '/tickets/:id',
  validate({ body: adminReplyTicketSchema }),
  asyncHandler(async (req, res) => {
    const update: Record<string, unknown> = { ...req.body, assignedTo: req.user!.id };
    if (req.body.status === 'resolved' || req.body.status === 'closed') {
      update.resolvedAt = new Date();
    }
    const ticket = await SupportTicket.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { new: true }
    );
    if (!ticket) throw new AppError('Ticket not found', 404, 'NOT_FOUND');
    await logAdminAction(req, 'ticket:update', 'support_ticket', ticket._id.toString(), req.body);
    sendSuccess(res, ticket, 'Support ticket updated');
  })
);

router.get(
  '/settings',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const settings = await AppSettings.findOne({ key: 'global' }).lean();
    sendSuccess(res, settings);
  })
);

router.patch(
  '/settings',
  requireRole('admin'),
  validate({ body: adminUpdateSettingsSchema }),
  asyncHandler(async (req, res) => {
    const settings = await AppSettings.findOneAndUpdate(
      { key: 'global' },
      { $set: req.body },
      { new: true, upsert: true }
    );
    await logAdminAction(req, 'settings:update', 'settings', 'global', req.body);
    sendSuccess(res, settings, 'Settings updated');
  })
);

router.get(
  '/audit-logs',
  requireRole('admin'),
  asyncHandler(async (_req, res) => {
    const logs = await AdminAuditLog.find().sort({ createdAt: -1 }).limit(100).lean();
    sendSuccess(res, logs);
  })
);

router.get(
  '/session-stats',
  asyncHandler(async (_req, res) => {
    const [totalSessions, videoSessions] = await Promise.all([
      ChatSession.countDocuments(),
      ChatSession.countDocuments({ hadVideoCall: true }),
    ]);
    sendSuccess(res, { totalSessions, videoSessions });
  })
);

export default router;
