import { parsePagination, buildPaginationMeta } from '../../src/common/utils/pagination';
import { signAccessToken, verifyAccessToken } from '../../src/common/utils/jwt';
import { catchAsync } from '../../src/common/utils/catch-async';
import { UserRole } from '../../src/common/constants';
import { UnauthorizedError } from '../../src/common/errors';

describe('parsePagination', () => {
  const allowed = ['createdAt', 'title'] as const;

  it('applies defaults when query is empty', () => {
    const result = parsePagination({}, allowed);
    expect(result).toEqual({
      page: 1,
      limit: 10,
      skip: 0,
      sortBy: 'createdAt',
      order: 'DESC',
    });
  });

  it('caps limit at the MAX_LIMIT (100) to prevent unbounded page sizes', () => {
    const result = parsePagination({ limit: 5000 }, allowed);
    expect(result.limit).toBe(100);
  });

  it('computes skip from page/limit', () => {
    const result = parsePagination({ page: 3, limit: 20 }, allowed);
    expect(result.skip).toBe(40);
  });

  it('falls back to the default sort field when sortBy is not whitelisted', () => {
    const result = parsePagination({ sortBy: 'password; DROP TABLE users' }, allowed);
    expect(result.sortBy).toBe('createdAt');
  });

  it('honors a whitelisted sortBy and ascending order', () => {
    const result = parsePagination({ sortBy: 'title', order: 'asc' }, allowed);
    expect(result.sortBy).toBe('title');
    expect(result.order).toBe('ASC');
  });
});

describe('buildPaginationMeta', () => {
  it('computes totalPages with ceiling', () => {
    expect(buildPaginationMeta(21, 1, 10)).toEqual({
      page: 1,
      limit: 10,
      total: 21,
      totalPages: 3,
    });
  });
});

describe('jwt helpers', () => {
  it('signs and verifies a token round-trip', () => {
    const token = signAccessToken({ sub: 'user-1', role: UserRole.ADMIN });
    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe('user-1');
    expect(payload.role).toBe(UserRole.ADMIN);
  });

  it('throws UnauthorizedError on a tampered/invalid token', () => {
    expect(() => verifyAccessToken('not-a-real-token')).toThrow(UnauthorizedError);
  });
});

describe('catchAsync', () => {
  it('forwards rejected errors to next()', async () => {
    const boom = new Error('boom');
    const next = jest.fn();
    const handler = catchAsync(async () => {
      throw boom;
    });

    await handler({} as never, {} as never, next);
    // allow the rejected promise microtask to flush
    await new Promise((r) => setImmediate(r));
    expect(next).toHaveBeenCalledWith(boom);
  });
});
