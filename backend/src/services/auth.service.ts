import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { env, hasGoogleOAuth, isProd } from '../config/env.js';
import { User, type IUser } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { EmailVerificationToken } from '../models/EmailVerificationToken.js';
import { PasswordResetToken } from '../models/PasswordResetToken.js';
import { TrialUsage } from '../models/TrialUsage.js';
import { AppError } from '../utils/AppError.js';
import { isAdult } from '../utils/age.js';
import { generateNumericOtp, generateRandomToken, sha256 } from '../utils/crypto.js';
import { getRefreshTokenExpiryDate, signAccessToken } from '../utils/jwt.js';
import { sendPasswordResetEmail, sendVerificationEmail } from './email.service.js';
import { getConfiguredTrialQuota, getTrialStatus } from './subscription.service.js';
import { applyReferralCode, ensureReferralCode } from './referrals.service.js';

export const REFRESH_COOKIE_NAME = 'omnilivein_rt';

export function getRefreshCookieOptions(expiresAt: Date) {
  const crossSiteHttps = isProd || Boolean(process.env.RENDER);
  return {
    httpOnly: true,
    secure: crossSiteHttps,
    sameSite: crossSiteHttps ? ('none' as const) : ('lax' as const),
    ...(crossSiteHttps ? { partitioned: true } : {}),
    expires: expiresAt,
    path: '/api/v1/auth',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function getClearRefreshCookieOptions() {
  const crossSiteHttps = isProd || Boolean(process.env.RENDER);
  return {
    httpOnly: true,
    secure: crossSiteHttps,
    sameSite: crossSiteHttps ? ('none' as const) : ('lax' as const),
    ...(crossSiteHttps ? { partitioned: true } : {}),
    path: '/api/v1/auth',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function sanitizeUser(user: IUser) {
  const unusedPasses = (user.freeGenderPasses ?? []).filter((p) => !p.used);
  return {
    id: user._id.toString(),
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl || '',
    bio: user.bio || '',
    dateOfBirth: user.dateOfBirth ? user.dateOfBirth.toISOString().slice(0, 10) : null,
    ageConfirmed: user.ageConfirmed,
    guidelinesAccepted: user.guidelinesAccepted,
    gender: user.gender,
    country: user.country,
    language: user.language,
    preferredMode: user.preferredMode,
    preferredGender: user.preferredGender,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    isProfileComplete: user.isProfileComplete,
    notificationsEnabled: user.notificationsEnabled,
    privacySettings: user.privacySettings,
    stats: user.stats,
    referralCode: user.referralCode || '',
    referralCount: user.referralCount ?? 0,
    referralPassCount: unusedPasses.length,
    createdAt: user.createdAt,
  };
}

export async function issueSessionTokens(
  user: IUser,
  meta: { rememberMe?: boolean; userAgent?: string; ipAddress?: string; familyId?: string }
) {
  const accessToken = signAccessToken({
    sub: user._id.toString(),
    role: user.role,
    email: user.email,
    username: user.username,
  });

  const rawRefreshToken = generateRandomToken(48);
  const tokenHash = sha256(rawRefreshToken);
  const rememberMe = meta.rememberMe ?? true;
  const expiresAt = getRefreshTokenExpiryDate(rememberMe);
  const familyId = meta.familyId ?? crypto.randomUUID();

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    familyId,
    rememberMe,
    userAgent: meta.userAgent?.slice(0, 256),
    ipAddress: meta.ipAddress?.slice(0, 64),
    expiresAt,
  });

  return { accessToken, rawRefreshToken, expiresAt, tokenHash, familyId };
}

export async function registerUser(
  input: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    dateOfBirth: string;
    gender: 'male' | 'female' | 'other' | 'prefer_not_to_say';
    country: string;
    ageConfirmed: boolean;
    guidelinesAccepted: boolean;
    referralCode?: string;
    rememberMe?: boolean;
  },
  meta: { userAgent?: string; ipAddress?: string }
) {
  const dob = new Date(input.dateOfBirth);
  if (!isAdult(dob, 18)) {
    throw new AppError(
      'OmniLiveIn is strictly restricted to adults aged 18 and above.',
      403,
      'AGE_RESTRICTED'
    );
  }

  const existing = await User.findOne({
    $or: [{ email: input.email.toLowerCase() }, { username: input.username.toLowerCase() }],
  }).lean();
  if (existing) {
    throw new AppError(
      existing.email === input.email.toLowerCase()
        ? 'An account with this email already exists'
        : 'This username is already taken',
      409,
      'DUPLICATE_ACCOUNT'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const now = new Date();

  const user = await User.create({
    fullName: input.fullName,
    username: input.username.toLowerCase(),
    email: input.email.toLowerCase(),
    passwordHash,
    dateOfBirth: dob,
    ageConfirmed: true,
    ageConfirmedAt: now,
    guidelinesAccepted: true,
    guidelinesAcceptedAt: now,
    gender: input.gender,
    country: input.country,
    language: 'en',
    isEmailVerified: false,
    isProfileComplete: true,
  });

  const quotaLimit = await getConfiguredTrialQuota();
  await TrialUsage.create({
    userId: user._id,
    usedCount: 0,
    quotaLimit,
    matches: [],
  });

  // Ensure every user gets a unique shareable referral code
  await ensureReferralCode(user._id);

  // Apply referral code if supplied (grants 1 Male 1-min + 1 Female 1-min pass; 3 friends = +5 min pass)
  if (input.referralCode?.trim()) {
    await applyReferralCode(user._id, input.referralCode).catch(() => undefined);
  }

  const freshUser = (await User.findById(user._id)) ?? user;

  const rawToken = generateRandomToken(32);
  const otp = generateNumericOtp(6);
  await EmailVerificationToken.create({
    userId: user._id,
    tokenHash: sha256(rawToken),
    otpHash: sha256(otp),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });

  const emailResult = await sendVerificationEmail(user.email, user.fullName, rawToken, otp);
  const session = await issueSessionTokens(freshUser, {
    rememberMe: input.rememberMe,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });
  const entitlements = await getTrialStatus(user._id);

  return {
    user: sanitizeUser(freshUser),
    entitlements,
    session,
    verificationEmailMode: emailResult.mode,
    // Expose dev-only verification preview only outside production when SMTP is unconfigured
    ...(env.NODE_ENV !== 'production' && emailResult.mode === 'dev_log'
      ? { devVerificationOtp: otp, devVerificationToken: rawToken }
      : {}),
  };
}

export async function loginUser(
  input: { email: string; password: string; rememberMe?: boolean },
  meta: { userAgent?: string; ipAddress?: string }
) {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.passwordHash || user.status === 'deleted') {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status === 'banned') {
    throw new AppError('Your account has been permanently banned', 403, 'ACCOUNT_BANNED');
  }
  if (
    user.status === 'suspended' &&
    (!user.suspendedUntil || user.suspendedUntil.getTime() > Date.now())
  ) {
    throw new AppError('Your account is currently suspended', 403, 'ACCOUNT_SUSPENDED');
  }

  user.lastSeenAt = new Date();
  await user.save();

  const session = await issueSessionTokens(user, {
    rememberMe: input.rememberMe,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });
  const entitlements = await getTrialStatus(user._id);

  return {
    user: sanitizeUser(user),
    entitlements,
    session,
  };
}

export async function loginWithGoogle(
  idToken: string,
  meta: { rememberMe?: boolean; userAgent?: string; ipAddress?: string }
) {
  if (!hasGoogleOAuth) {
    throw new AppError(
      'Google OAuth is not configured on the server. Set GOOGLE_CLIENT_ID in Render/server Environment variables (not .env.example).',
      503,
      'OAUTH_NOT_CONFIGURED'
    );
  }

  const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);
  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError('Invalid or expired Google sign-in token', 401, 'INVALID_GOOGLE_TOKEN');
  }

  if (!payload || !payload.email || !payload.sub) {
    throw new AppError('Invalid Google token', 401, 'INVALID_GOOGLE_TOKEN');
  }

  let user = await User.findOne({
    $or: [{ googleId: payload.sub }, { email: payload.email.toLowerCase() }],
  });

  if (!user) {
    const baseUsername = payload.email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '')
      .slice(0, 20);
    const username = `${baseUsername || 'user'}_${crypto.randomBytes(3).toString('hex')}`;

    user = await User.create({
      fullName: payload.name || 'OmniLiveIn User',
      username,
      email: payload.email.toLowerCase(),
      googleId: payload.sub,
      avatarUrl: payload.picture || '',
      isEmailVerified: Boolean(payload.email_verified),
      isProfileComplete: false, // Prompts age & profile setup
      ageConfirmed: false,
      guidelinesAccepted: false,
      gender: 'prefer_not_to_say',
      country: 'IN',
    });

    const quotaLimit = await getConfiguredTrialQuota();
    await TrialUsage.create({
      userId: user._id,
      usedCount: 0,
      quotaLimit,
      matches: [],
    });

    await ensureReferralCode(user._id);
  } else {
    if (user.status === 'deleted') {
      throw new AppError('This account has been deleted', 403, 'ACCOUNT_DELETED');
    }
    if (!user.googleId) {
      user.googleId = payload.sub;
    }
    if (payload.email_verified && !user.isEmailVerified) {
      user.isEmailVerified = true;
    }
    if (payload.picture && !user.avatarUrl) {
      user.avatarUrl = payload.picture;
    }
  }

  if (user.status === 'banned') {
    throw new AppError('Your account has been permanently banned', 403, 'ACCOUNT_BANNED');
  }
  if (
    user.status === 'suspended' &&
    (!user.suspendedUntil || user.suspendedUntil.getTime() > Date.now())
  ) {
    throw new AppError('Your account is currently suspended', 403, 'ACCOUNT_SUSPENDED');
  }

  user.lastSeenAt = new Date();
  await user.save();

  const session = await issueSessionTokens(user, meta);
  const entitlements = await getTrialStatus(user._id);
  return { user: sanitizeUser(user), entitlements, session };
}

export async function rotateRefreshToken(
  rawToken: string,
  meta: { userAgent?: string; ipAddress?: string }
) {
  const tokenHash = sha256(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  // Reuse detection: if an already-revoked token is replayed, revoke entire token family!
  if (stored.isRevoked) {
    await RefreshToken.updateMany({ familyId: stored.familyId }, { $set: { isRevoked: true } });
    throw new AppError(
      'Security alert: refresh token reuse detected. Please log in again.',
      401,
      'TOKEN_REUSE_DETECTED'
    );
  }

  if (stored.expiresAt.getTime() <= Date.now()) {
    stored.isRevoked = true;
    await stored.save();
    throw new AppError('Refresh token expired', 401, 'REFRESH_TOKEN_EXPIRED');
  }

  const user = await User.findById(stored.userId);
  if (!user || user.status === 'deleted' || user.status === 'banned') {
    stored.isRevoked = true;
    await stored.save();
    throw new AppError('Account unavailable', 401, 'ACCOUNT_UNAVAILABLE');
  }

  const nextSession = await issueSessionTokens(user, {
    rememberMe: stored.rememberMe,
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    familyId: stored.familyId,
  });

  stored.isRevoked = true;
  stored.replacedByHash = nextSession.tokenHash;
  await stored.save();

  const entitlements = await getTrialStatus(user._id);
  return { user: sanitizeUser(user), entitlements, session: nextSession };
}

export async function revokeRefreshToken(rawToken?: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = sha256(rawToken);
  await RefreshToken.findOneAndUpdate({ tokenHash }, { $set: { isRevoked: true } });
}

export async function verifyEmailTokenOrOtp(input: { token?: string; email?: string; otp?: string }) {
  let doc;
  if (input.token) {
    doc = await EmailVerificationToken.findOne({
      tokenHash: sha256(input.token),
      usedAt: { $exists: false },
      expiresAt: { $gt: new Date() },
    });
  } else if (input.email && input.otp) {
    const user = await User.findOne({ email: input.email.toLowerCase() }).select('_id');
    if (user) {
      doc = await EmailVerificationToken.findOne({
        userId: user._id,
        otpHash: sha256(input.otp),
        usedAt: { $exists: false },
        expiresAt: { $gt: new Date() },
      });
    }
  }

  if (!doc) {
    throw new AppError('Invalid or expired verification code/link', 400, 'INVALID_VERIFICATION');
  }

  doc.usedAt = new Date();
  await doc.save();

  const user = await User.findByIdAndUpdate(
    doc.userId,
    { $set: { isEmailVerified: true } },
    { new: true }
  );
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  return sanitizeUser(user);
}

export async function resendVerification(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  if (user.isEmailVerified) {
    return { alreadyVerified: true };
  }

  await EmailVerificationToken.deleteMany({ userId: user._id, usedAt: { $exists: false } });
  const rawToken = generateRandomToken(32);
  const otp = generateNumericOtp(6);
  await EmailVerificationToken.create({
    userId: user._id,
    tokenHash: sha256(rawToken),
    otpHash: sha256(otp),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });

  const emailResult = await sendVerificationEmail(user.email, user.fullName, rawToken, otp);
  return {
    sent: true,
    mode: emailResult.mode,
    ...(env.NODE_ENV !== 'production' && emailResult.mode === 'dev_log'
      ? { devVerificationOtp: otp, devVerificationToken: rawToken }
      : {}),
  };
}

export async function requestPasswordReset(email: string) {
  const user = await User.findOne({ email: email.toLowerCase(), status: { $ne: 'deleted' } });
  if (!user) {
    // Prevent email enumeration
    return { requested: true };
  }

  await PasswordResetToken.deleteMany({ userId: user._id, usedAt: { $exists: false } });
  const rawToken = generateRandomToken(32);
  await PasswordResetToken.create({
    userId: user._id,
    tokenHash: sha256(rawToken),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
  });

  const emailResult = await sendPasswordResetEmail(user.email, user.fullName, rawToken);
  return {
    requested: true,
    ...(env.NODE_ENV !== 'production' && emailResult.mode === 'dev_log'
      ? { devResetToken: rawToken }
      : {}),
  };
}

export async function resetPassword(token: string, newPassword: string) {
  const doc = await PasswordResetToken.findOne({
    tokenHash: sha256(token),
    usedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  });

  if (!doc) {
    throw new AppError('Invalid or expired password reset link', 400, 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await User.findByIdAndUpdate(doc.userId, { $set: { passwordHash } });
  doc.usedAt = new Date();
  await doc.save();

  // Revoke all refresh tokens across devices after password reset
  await RefreshToken.updateMany({ userId: doc.userId }, { $set: { isRevoked: true } });
}
