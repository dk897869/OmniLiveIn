import { z } from 'zod';

export const createReportSchema = z.object({
  reportedUserId: z.string().min(10).optional(),
  sessionId: z.string().min(4).optional(),
  reason: z.enum([
    'harassment',
    'nudity_inappropriate',
    'spam_scam',
    'underage_concern',
    'hate_speech',
    'impersonation',
    'other',
  ]),
  description: z.string().trim().max(1000).optional().default(''),
});

export const appealReportSchema = z.object({
  appealText: z.string().trim().min(10).max(1000),
});

export const blockUserSchema = z.object({
  blockedUserId: z.string().min(10).optional(),
  sessionId: z.string().min(4).optional(),
  reason: z.string().trim().max(250).optional(),
});

export const createSupportTicketSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  subject: z.string().trim().min(3).max(160),
  category: z
    .enum(['billing', 'technical', 'safety', 'account', 'general'])
    .optional()
    .default('general'),
  message: z.string().trim().min(10).max(2500),
});

export const matchmakingEligibilitySchema = z.object({
  mode: z.enum(['text', 'video']),
  preference: z.enum(['random', 'only_girls', 'only_boys']),
});
