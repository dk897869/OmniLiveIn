import { Router } from 'express';
import bcrypt from 'bcrypt';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { authenticate } from '../middlewares/auth.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import { validate } from '../middlewares/validate.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  loginUser,
  loginWithGoogle,
  REFRESH_COOKIE_NAME,
  registerUser,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  revokeRefreshToken,
  rotateRefreshToken,
  sanitizeUser,
  verifyEmailTokenOrOtp,
} from '../services/auth.service.js';
import { getTrialStatus } from '../services/subscription.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { env, hasGoogleOAuth } from '../config/env.js';

const router = Router();

router.get('/config', (_req, res) => {
  sendSuccess(res, {
    googleOAuthEnabled: hasGoogleOAuth,
    googleClientId: hasGoogleOAuth ? env.GOOGLE_CLIENT_ID : '',
    minimumAge: 18,
  });
});

router.post(
  '/signup',
  authLimiter,
  validate({ body: signupSchema }),
  asyncHandler(async (req, res) => {
    const result = await registerUser(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.session.rawRefreshToken,
      getRefreshCookieOptions(result.session.expiresAt)
    );
    sendSuccess(
      res,
      {
        accessToken: result.session.accessToken,
        user: result.user,
        entitlements: result.entitlements,
        verificationEmailMode: result.verificationEmailMode,
        ...(result.devVerificationOtp ? { devVerificationOtp: result.devVerificationOtp } : {}),
        ...(result.devVerificationToken ? { devVerificationToken: result.devVerificationToken } : {}),
      },
      'Account created successfully. Please verify your email.',
      201
    );
  })
);

router.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await loginUser(req.body, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.session.rawRefreshToken,
      getRefreshCookieOptions(result.session.expiresAt)
    );
    sendSuccess(
      res,
      {
        accessToken: result.session.accessToken,
        user: result.user,
        entitlements: result.entitlements,
      },
      'Logged in successfully'
    );
  })
);

router.post(
  '/google',
  authLimiter,
  validate({ body: googleAuthSchema }),
  asyncHandler(async (req, res) => {
    const result = await loginWithGoogle(req.body.idToken, {
      rememberMe: req.body.rememberMe,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.session.rawRefreshToken,
      getRefreshCookieOptions(result.session.expiresAt)
    );
    sendSuccess(
      res,
      {
        accessToken: result.session.accessToken,
        user: result.user,
        entitlements: result.entitlements,
      },
      'Signed in with Google'
    );
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
    }

    const result = await rotateRefreshToken(rawToken, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.session.rawRefreshToken,
      getRefreshCookieOptions(result.session.expiresAt)
    );
    sendSuccess(
      res,
      {
        accessToken: result.session.accessToken,
        user: result.user,
        entitlements: result.entitlements,
      },
      'Session refreshed'
    );
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await revokeRefreshToken(rawToken);
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    sendSuccess(res, null, 'Logged out successfully');
  })
);

router.post(
  '/verify-email',
  authLimiter,
  validate({ body: verifyEmailSchema }),
  asyncHandler(async (req, res) => {
    const user = await verifyEmailTokenOrOtp(req.body);
    sendSuccess(res, { user }, 'Email verified successfully');
  })
);

router.post(
  '/resend-verification',
  authenticate,
  authLimiter,
  asyncHandler(async (req, res) => {
    const result = await resendVerification(req.user!.id);
    sendSuccess(res, result, 'Verification email processed');
  })
);

router.post(
  '/forgot-password',
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(async (req, res) => {
    const result = await requestPasswordReset(req.body.email);
    sendSuccess(
      res,
      result,
      'If an account exists for that email, password reset instructions have been sent.'
    );
  })
);

router.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    await resetPassword(req.body.token, req.body.password);
    sendSuccess(res, null, 'Password updated successfully. Please log in.');
  })
);

router.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id).select('+passwordHash');
    if (!user || !user.passwordHash) {
      throw new AppError('Password login is not configured for this account', 400, 'NO_PASSWORD');
    }
    const valid = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
    }
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    await RefreshToken.updateMany({ userId: user._id }, { $set: { isRevoked: true } });
    sendSuccess(res, null, 'Password changed successfully');
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    const entitlements = await getTrialStatus(user._id);
    sendSuccess(res, { user: sanitizeUser(user), entitlements });
  })
);

router.delete(
  '/account',
  authenticate,
  validate({ body: deleteAccountSchema }),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user!.id).select('+passwordHash');
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    if (user.passwordHash) {
      if (!req.body.password) {
        throw new AppError('Password is required to delete your account', 400, 'PASSWORD_REQUIRED');
      }
      const valid = await bcrypt.compare(req.body.password, user.passwordHash);
      if (!valid) throw new AppError('Incorrect password', 400, 'INVALID_PASSWORD');
    }
    user.status = 'deleted';
    user.email = `deleted_${user._id}@deleted.invalid`;
    user.username = `deleted_${user._id}`;
    user.fullName = 'Deleted User';
    user.avatarUrl = '';
    user.bio = '';
    await user.save();
    await RefreshToken.updateMany({ userId: user._id }, { $set: { isRevoked: true } });
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    sendSuccess(res, null, 'Account deleted permanently');
  })
);

export default router;
