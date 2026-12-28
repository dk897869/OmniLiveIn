import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';

export type UserRole = 'user' | 'support' | 'moderator' | 'admin';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  username: string;
  type: 'access';
}

export function signAccessToken(payload: Omit<AccessTokenPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'omnilivein',
    audience: 'omnilivein-web',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'omnilivein',
    audience: 'omnilivein-web',
  }) as AccessTokenPayload;

  if (!decoded || decoded.type !== 'access' || !decoded.sub) {
    throw new Error('Invalid access token');
  }
  return decoded;
}

export function getRefreshTokenExpiryDate(rememberMe = true): Date {
  const days = rememberMe ? env.JWT_REFRESH_EXPIRES_DAYS : 1;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}
