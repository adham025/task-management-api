import { NextFunction, Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { ApiError } from '../common/errors';
import { logger } from '../config/logger';
import { isProd } from '../config/env';

interface ErrorBody {
  success: false;
  error: {
    name: string;
    message: string;
    details?: unknown;
    stack?: string;
  };
}

/**
 * Centralized error handler (mounted LAST in app.ts). Every error in the app
 * funnels here. Maps known error types to HTTP status codes, hides internals
 * for unexpected 500s, and never leaks stack traces in production.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  let statusCode = 500;
  let message = 'Internal server error';
  let name = 'InternalServerError';
  let details: unknown;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    name = err.name;
    details = err.details;
  } else if (err instanceof QueryFailedError) {
    // Map Postgres unique-violation (23505) to a clean 409 instead of a 500.
    const code = (err as QueryFailedError & { code?: string }).code;
    if (code === '23505') {
      statusCode = 409;
      name = 'ConflictError';
      message = 'A record with the same unique field already exists';
    } else {
      name = 'DatabaseError';
    }
  } else if (err instanceof Error) {
    message = err.message || message;
  }

  // Unexpected (non-operational) errors are logged with full context.
  if (statusCode >= 500) {
    logger.error('Unhandled error', err);
  }

  const body: ErrorBody = {
    success: false,
    error: {
      name,
      // Never expose raw internal messages for 500s in production.
      message: statusCode >= 500 && isProd ? 'Internal server error' : message,
      ...(details ? { details } : {}),
    },
  };

  if (!isProd && err instanceof Error && err.stack) {
    body.error.stack = err.stack;
  }

  res.status(statusCode).json(body);
}
