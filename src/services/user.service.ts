import { Repository } from 'typeorm';
import { AppDataSource } from '../config/data-source';
import { User } from '../entities/user.entity';
import { UserRole } from '../common/constants';
import {
  buildPaginationMeta,
  parsePagination,
  PaginationQuery,
} from '../common/utils/pagination';
import { NotFoundError } from '../common/errors';
import { PaginationMeta } from '../common/utils/response';

const USER_SORT_FIELDS = ['createdAt', 'name', 'email', 'role'] as const;

export interface CreateUserData {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

/**
 * Owns ALL user persistence. Higher layers (auth.service, controllers) go
 * through here rather than touching the repository directly, so query logic
 * lives in one place.
 */
export class UserService {
  // Repo is resolved lazily so importing this module never touches an
  // uninitialized DataSource (tests inject a mock; runtime uses the real repo).
  constructor(private readonly injectedRepo?: Repository<User>) {}

  private get repo(): Repository<User> {
    return this.injectedRepo ?? AppDataSource.getRepository(User);
  }

  /** Includes passwordHash (normally `select:false`) for login verification. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.repo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findByIdOrFail(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundError('User not found');
    return user;
  }

  create(data: CreateUserData): Promise<User> {
    const user = this.repo.create(data);
    return this.repo.save(user);
  }

  async list(query: PaginationQuery): Promise<{ data: User[]; meta: PaginationMeta }> {
    const { page, limit, skip, sortBy, order } = parsePagination(query, USER_SORT_FIELDS);
    const [data, total] = await this.repo.findAndCount({
      order: { [sortBy]: order },
      skip,
      take: limit,
    });
    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  async updateRole(id: string, role: UserRole): Promise<User> {
    const user = await this.findByIdOrFail(id);
    user.role = role;
    return this.repo.save(user);
  }
}

export const userService = new UserService();
