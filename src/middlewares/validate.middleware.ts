import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodSchema } from 'zod';
import { BadRequestError } from '../common/errors';

export interface RequestSchemas {
  body?: ZodSchema;
  params?: ZodSchema;
  query?: ZodSchema;
}

/**
 * Generic request validator — the single place request shape is checked.
 * Validates whichever of body/params/query a schema is provided for, and
 * replaces each segment with the parsed (coerced, defaulted) value so
 * controllers/services receive clean, typed input. No hand-rolled
 * `if (!req.body.x)` checks anywhere else.
 */
export function validate(schemas: RequestSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) {
        // req.query is a read-only getter on some Express versions; assign via defineProperty-safe path.
        Object.assign(req.query, schemas.query.parse(req.query));
      }
      if (schemas.body) req.body = schemas.body.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.issues.map((i) => ({
          field: i.path.join('.'),
          message: i.message,
        }));
        throw new BadRequestError('Validation failed', details);
      }
      throw err;
    }
  };
}
