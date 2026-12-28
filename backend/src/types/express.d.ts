import type { UserRole } from '../utils/jwt.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        username: string;
        role: UserRole;
        gender: 'male' | 'female' | 'other' | 'prefer_not_to_say';
        isEmailVerified: boolean;
        status: 'active' | 'suspended' | 'banned' | 'deleted';
      };
      rawBody?: Buffer;
    }
  }
}

export {};
