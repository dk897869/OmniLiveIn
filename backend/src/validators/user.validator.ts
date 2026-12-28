import { z } from 'zod';

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/)
    .optional(),
  bio: z.string().trim().max(240).optional(),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
  country: z.string().trim().min(2).max(60).optional(),
  language: z.string().trim().min(2).max(20).optional(),
  dateOfBirth: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Valid date of birth required')
    .optional(),
  ageConfirmed: z.boolean().optional(),
  guidelinesAccepted: z.boolean().optional(),
  preferredMode: z.enum(['text', 'video']).optional(),
  preferredGender: z.enum(['random', 'only_girls', 'only_boys']).optional(),
  notificationsEnabled: z.boolean().optional(),
  privacySettings: z
    .object({
      showCountry: z.boolean().optional(),
      allowVideoRequests: z.boolean().optional(),
      saveSessionMetadata: z.boolean().optional(),
    })
    .optional(),
});
