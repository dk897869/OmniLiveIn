import crypto from 'crypto';
import { env, hasTurn } from '../config/env.js';

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/**
 * Generates short-lived Coturn REST API credentials (RFC draft-uberti-behave-turn-rest)
 * so the permanent TURN_SHARED_SECRET never leaves the backend.
 */
export function generateIceServers(userId: string, ttlSeconds = 3600): {
  iceServers: IceServerConfig[];
  hasTurnRelay: boolean;
  expiresAt: string;
} {
  const iceServers: IceServerConfig[] = [];

  if (env.STUN_URL) {
    iceServers.push({
      urls: env.STUN_URL.split(',')
        .map((u) => u.trim())
        .filter(Boolean),
    });
  }

  const expiryEpoch = Math.floor(Date.now() / 1000) + ttlSeconds;

  if (hasTurn) {
    const username = `${expiryEpoch}:${userId}`;
    const credential = crypto
      .createHmac('sha1', env.TURN_SHARED_SECRET)
      .update(username)
      .digest('base64');

    const turnUrls = env.TURN_URL.split(',')
      .map((u) => u.trim())
      .filter(Boolean);

    iceServers.push({
      urls: turnUrls,
      username,
      credential,
    });
  }

  return {
    iceServers,
    hasTurnRelay: hasTurn,
    expiresAt: new Date(expiryEpoch * 1000).toISOString(),
  };
}
