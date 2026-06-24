import { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../common/utils/jwt';
import { UnauthorizedError } from '../common/errors';

/**
 * Authentication middleware — the single place a request is authenticated.
 * Extracts the Bearer token, verifies it, and attaches `req.user = { id, role }`.
 * Throws 401 on a missing/malformed/invalid token.
 *
 * Note: it trusts the signed token's `role` claim rather than re-querying the DB
 * on every request (stateless JWT). Roles only change through the gated admin
 * endpoint, and tokens are short-lived, so this is the right trade-off here.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or malformed Authorization header');
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    throw new UnauthorizedError('Missing bearer token');
  }

  const payload = verifyAccessToken(token);
  req.user = { id: payload.sub, role: payload.role };
  next();
}
