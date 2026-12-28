import { z } from 'zod';

export const adminUserActionSchema = z.object({
  action: z.enum(['suspend', 'ban', 'unban', 'set_role']),
  reason: z.string().trim().max(400).optional(),
  durationDays: z.coerce.number().int().min(1).max(365).optional(),
  role: z.enum(['user', 'support', 'moderator', 'admin']).optional(),
});

export const adminReviewReportSchema = z.object({
  status: z.enum(['reviewing', 'resolved', 'dismissed']),
  actionTaken: z.enum(['none', 'warning', 'suspended', 'banned']).optional(),
  reviewNotes: z.string().trim().max(1000).optional(),
  appealStatus: z.enum(['none', 'pending', 'accepted', 'rejected']).optional(),
});

export const adminUpdatePlanSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  priceInr: z.coerce.number().min(0).optional(),
  durationLabel: z.string().trim().max(60).optional(),
  recommended: z.boolean().optional(),
  isActive: z.boolean().optional(),
  features: z.array(z.string().trim().min(2).max(120)).optional(),
});

export const adminUpdateSettingsSchema = z.object({
  freeGenderFilterMatches: z.coerce.number().int().min(0).max(20).optional(),
  maintenanceMode: z.boolean().optional(),
  storeMessagesForModeration: z.boolean().optional(),
  messageRetentionDays: z.coerce.number().int().min(1).max(90).optional(),
  maxMessageLength: z.coerce.number().int().min(100).max(2000).optional(),
  matchmakingTimeoutSeconds: z.coerce.number().int().min(10).max(180).optional(),
  reconnectGraceSeconds: z.coerce.number().int().min(5).max(60).optional(),
  allowVideoCalls: z.boolean().optional(),
});

export const adminReplyTicketSchema = z.object({
  status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  adminReply: z.string().trim().max(2500).optional(),
});
