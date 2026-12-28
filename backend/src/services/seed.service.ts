import bcrypt from 'bcrypt';
import { DEFAULT_PLANS } from '../config/plans.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppSettings } from '../models/AppSettings.js';
import { SubscriptionPlan } from '../models/SubscriptionPlan.js';
import { User } from '../models/User.js';

export async function seedDefaults(): Promise<void> {
  // Seed AppSettings singleton
  await AppSettings.findOneAndUpdate(
    { key: 'global' },
    {
      $setOnInsert: {
        key: 'global',
        freeGenderFilterMatches: env.FREE_GENDER_FILTER_MATCHES,
        maintenanceMode: false,
        storeMessagesForModeration: env.STORE_MESSAGES_FOR_MODERATION,
        messageRetentionDays: 7,
        maxMessageLength: 800,
        matchmakingTimeoutSeconds: 45,
        reconnectGraceSeconds: 20,
        allowVideoCalls: true,
      },
    },
    { upsert: true, new: true }
  );

  // Seed Subscription Plans (idempotent)
  for (const plan of DEFAULT_PLANS) {
    await SubscriptionPlan.findOneAndUpdate(
      { slug: plan.slug },
      { $setOnInsert: plan },
      { upsert: true, new: true }
    );
  }

  // Seed initial Admin user if configured and absent
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const existingAdmin = await User.findOne({ email: env.ADMIN_EMAIL.toLowerCase() });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
      await User.create({
        fullName: 'OmniLiveIn Admin',
        username: 'omnilivein_admin',
        email: env.ADMIN_EMAIL.toLowerCase(),
        passwordHash,
        dateOfBirth: new Date('1995-01-01'),
        ageConfirmed: true,
        ageConfirmedAt: new Date(),
        guidelinesAccepted: true,
        guidelinesAcceptedAt: new Date(),
        gender: 'prefer_not_to_say',
        country: 'IN',
        language: 'en',
        role: 'admin',
        status: 'active',
        isEmailVerified: true,
        isProfileComplete: true,
      });
      logger.info({ email: env.ADMIN_EMAIL }, 'Seeded initial admin account');
    }
  }
}
