import { NextFunction, Request, Response } from 'express';
import { NotFoundError } from '../common/errors';

/** Catches any request that matched no route and turns it into a 404 ApiError. */
export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}
