import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken, type UserRole } from '../utils/jwt.js';
import { User } from '../models/User.js';

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication token missing', 401, 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError('Invalid or expired access token', 401, 'TOKEN_EXPIRED');
    }

    const user = await User.findById(payload.sub)
      .select('email username role gender isEmailVerified status suspendedUntil')
      .lean();

    if (!user || user.status === 'deleted') {
      throw new AppError('Account not found', 401, 'ACCOUNT_NOT_FOUND');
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

    req.user = {
      id: user._id.toString(),
      email: user.email,
      username: user.username,
      role: user.role,
      gender: user.gender,
      isEmailVerified: user.isEmailVerified,
      status: user.status,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError('You do not have permission to perform this action', 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export function requireVerifiedEmail(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  if (!req.user.isEmailVerified) {
    next(new AppError('Please verify your email address to continue', 403, 'EMAIL_NOT_VERIFIED'));
    return;
  }
  next();
}
