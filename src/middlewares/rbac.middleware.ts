import { NextFunction, Request, Response } from 'express';
import { UserRole } from '../common/constants';
import { ForbiddenError, UnauthorizedError } from '../common/errors';

/**
 * Role-based access control factory — the single place a role is checked.
 * `authorize('admin')` returns a middleware that 403s unless the authenticated
 * user has one of the allowed roles. Must run after `authenticate`.
 */
export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      // Defensive: authorize should always be chained after authenticate.
      throw new UnauthorizedError('Authentication required');
    }
    if (!allowedRoles.includes(req.user.role)) {
      throw new ForbiddenError('You do not have permission to perform this action');
    }
    next();
  };
}
