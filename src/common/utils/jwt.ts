import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { UserRole } from '../constants';
import { UnauthorizedError } from '../errors';

export interface JwtPayload {
  sub: string; // user id
  role: UserRole;
}

/** Signs an access token. The only place tokens are created. */
export function signAccessToken(payload: JwtPayload): string {
  const options: SignOptions = { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

/** Verifies a token and returns its payload. Throws 401 on any failure. */
export function verifyAccessToken(token: string): JwtPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload & {
      iat: number;
      exp: number;
    };
    return { sub: decoded.sub, role: decoded.role };
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
}
