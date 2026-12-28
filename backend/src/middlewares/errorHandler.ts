import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';
import { logger } from '../config/logger.js';
import { isProd } from '../config/env.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.code, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({
      field: i.path.join('.'),
      message: i.message,
    }));
    sendError(res, 'Validation failed', 400, 'VALIDATION_ERROR', details);
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    sendError(res, `Invalid identifier for ${err.path}`, 400, 'INVALID_ID');
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    sendError(res, 'Database validation failed', 400, 'VALIDATION_ERROR');
    return;
  }

  const mongoErr = err as { code?: number; keyValue?: Record<string, unknown> };
  if (mongoErr?.code === 11000) {
    const field = Object.keys(mongoErr.keyValue ?? {})[0] ?? 'field';
    sendError(res, `A record with this ${field} already exists`, 409, 'DUPLICATE_KEY');
    return;
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, 'Unhandled server error');
  const message =
    !isProd && err instanceof Error ? err.message : 'An unexpected error occurred';
  sendError(res, message, 500, 'INTERNAL_ERROR');
}
