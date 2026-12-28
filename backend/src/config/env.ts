import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/omnilivein'),
  REDIS_URL: z.string().optional().default(''),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  ADMIN_EMAIL: z.string().email().optional().default('admin@omnilivein.local'),
  ADMIN_PASSWORD: z.string().min(8).optional().default('ChangeMeStrong!2026'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev_only_access_secret_change_in_production_2026'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev_only_refresh_secret_change_in_production_2026'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  GOOGLE_CLIENT_ID: z.string().optional().default('').transform((v) => v.trim()),
  VITE_GOOGLE_CLIENT_ID: z.string().optional().default('').transform((v) => v.trim()),
  GOOGLE_CLIENT_SECRET: z.string().optional().default('').transform((v) => v.trim()),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().optional().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default('OmniLiveIn <no-reply@omnilivein.local>'),
  TURN_URL: z.string().optional().default(''),
  TURN_SHARED_SECRET: z.string().optional().default(''),
  STUN_URL: z.string().optional().default('stun:stun.l.google.com:19302'),
  FREE_GENDER_FILTER_MATCHES: z.coerce.number().int().min(0).max(20).default(2),
  MODERATION_PROVIDER: z.enum(['none', 'webhook']).default('none'),
  STORE_MESSAGES_FOR_MODERATION: z
    .string()
    .optional()
    .transform((v) => v === 'true')
    .default('false'),
  COOKIE_DOMAIN: z.string().optional().default(''),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = {
  ...parsed.data,
  GOOGLE_CLIENT_ID: parsed.data.GOOGLE_CLIENT_ID || parsed.data.VITE_GOOGLE_CLIENT_ID,
};

export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
export const hasRazorpay = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
export const hasGoogleOAuth = Boolean(env.GOOGLE_CLIENT_ID);
export const hasSmtp = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
export const hasTurn = Boolean(env.TURN_URL && env.TURN_SHARED_SECRET);
export const hasRedis = Boolean(env.REDIS_URL);

const DEPLOYED_FRONTEND_ORIGINS = ['https://lambent-kitten-6e80c9.netlify.app'];

export const allowedOrigins = Array.from(
  new Set([
    ...env.CLIENT_URL.split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    ...DEPLOYED_FRONTEND_ORIGINS,
  ])
);

function originPatternMatches(origin: string, pattern: string): boolean {
  if (pattern === origin) return true;
  if (!pattern.includes('*')) return false;
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-zA-Z0-9-]+');
  return new RegExp(`^${escaped}$`).test(origin);
}

export function isOriginAllowed(origin?: string): boolean {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  return allowedOrigins.some((pattern) => originPatternMatches(normalized, pattern));
}
