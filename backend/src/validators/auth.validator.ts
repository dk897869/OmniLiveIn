import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password is too long')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const signupSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(80),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, 'Username must be at least 3 characters')
      .max(30)
      .regex(/^[a-z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
    email: z.string().trim().toLowerCase().email('Valid email address required'),
    password: passwordSchema,
    confirmPassword: z.string(),
    dateOfBirth: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid date of birth required'),
    gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']),
    country: z.string().trim().min(2).max(60).default('IN'),
    ageConfirmed: z.literal(true, {
      errorMap: () => ({ message: 'You must confirm that you are 18 years or older' }),
    }),
    guidelinesAccepted: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the community guidelines and terms' }),
    }),
    referralCode: z.string().trim().max(20).optional(),
    rememberMe: z.boolean().optional().default(true),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(true),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(10, 'Google ID token is required'),
  rememberMe: z.boolean().optional().default(true),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  otp: z.string().length(6).regex(/^\d{6}$/).optional(),
}).refine((d) => Boolean(d.token || (d.email && d.otp)), {
  message: 'Provide either verification token or email with 6-digit OTP',
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, 'Reset token is required'),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const deleteAccountSchema = z.object({
  password: z.string().optional(),
  confirmText: z.literal('DELETE', {
    errorMap: () => ({ message: 'Type DELETE to confirm account deletion' }),
  }),
});
