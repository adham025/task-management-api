import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { UserRole } from '../common/constants';
import { User } from '../entities/user.entity';
import { ConflictError, UnauthorizedError } from '../common/errors';
import { signAccessToken } from '../common/utils/jwt';
import { UserService, userService } from './user.service';
import { RegisterInput, LoginInput } from '../validations/auth.validation';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

/** Strips passwordHash before a user object ever leaves the service layer. */
export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Orchestrates registration and login: hashing, role assignment, JWT signing.
 * All auth business logic lives here (not in controllers), so it is unit-testable
 * without the HTTP layer.
 */
export class AuthService {
  constructor(private readonly users: UserService = userService) {}

  async register(input: RegisterInput): Promise<PublicUser> {
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);

    // Role is hard-coded — never taken from client input. This is the
    // privilege-escalation guard: the public endpoint can only ever mint members.
    const user = await this.users.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: UserRole.MEMBER,
    });

    return toPublicUser(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmailWithPassword(input.email);
    // Same generic error whether the email is unknown or the password is wrong,
    // so we don't leak which emails are registered.
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = signAccessToken({ sub: user.id, role: user.role });
    return { user: toPublicUser(user), token };
  }
}

export const authService = new AuthService();
