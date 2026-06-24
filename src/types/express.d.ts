import { UserRole } from '../common/constants';

/**
 * Augments Express's Request with the authenticated principal that
 * `auth.middleware` attaches. Kept intentionally minimal: id + role is all the
 * HTTP layer ever needs for authorization decisions.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface AuthenticatedUser {
      id: string;
      role: UserRole;
    }
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
