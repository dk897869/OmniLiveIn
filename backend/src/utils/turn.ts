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
const DEFAULT_STUN_SERVERS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
  'stun:stun2.l.google.com:19302',
  'stun:stun.cloudflare.com:3478',
];

export function generateIceServers(userId: string, ttlSeconds = 3600): {
  iceServers: IceServerConfig[];
  hasTurnRelay: boolean;
  expiresAt: string;
} {
  const configuredStun = (env.STUN_URL || '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  const stunUrls = Array.from(new Set([...configuredStun, ...DEFAULT_STUN_SERVERS]));

  const iceServers: IceServerConfig[] = [{ urls: stunUrls }];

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
