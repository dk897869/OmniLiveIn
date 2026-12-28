import { env } from '../config/env.js';

export interface ModerationResult {
  automated: boolean;
  provider: string;
  flagged: boolean;
  reason?: string;
}

export interface ModerationProvider {
  readonly name: string;
  readonly isAutomated: boolean;
  checkText(text: string): Promise<ModerationResult>;
}

/**
 * Default honest provider when no external moderation credentials are configured.
 * Does NOT falsely claim automated AI moderation is active.
 */
class UnconfiguredModerationProvider implements ModerationProvider {
  readonly name = 'none';
  readonly isAutomated = false;

  async checkText(_text: string): Promise<ModerationResult> {
    return {
      automated: false,
      provider: 'none',
      flagged: false,
    };
  }
}

export function getModerationProvider(): ModerationProvider {
  // Additional external providers (e.g. OpenAI Moderation, Sightengine, Hive)
  // can be wired here when credentials are configured.
  if (env.MODERATION_PROVIDER === 'none') {
    return new UnconfiguredModerationProvider();
  }
  return new UnconfiguredModerationProvider();
}

export function getModerationStatus() {
  const provider = getModerationProvider();
  return {
    automatedModerationActive: provider.isAutomated,
    provider: provider.name,
    humanReviewEnabled: true,
    reportingEnabled: true,
    blockingEnabled: true,
  };
}
