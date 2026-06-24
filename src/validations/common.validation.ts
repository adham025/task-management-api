import { z } from 'zod';
import { PAGINATION } from '../common/constants';

/** Reusable UUID path-param schema factory, e.g. idParam('projectId'). */
export const idParam = (name = 'id') =>
  z.object({
    [name]: z.string().uuid(`${name} must be a valid UUID`),
  });

/**
 * Shared pagination/sorting query schema. `limit` is capped at MAX_LIMIT so a
 * client can't request an unbounded page size (a real perf/DoS concern).
 * `sortBy` whitelisting is enforced later in the pagination util per-resource.
 */
export const paginationQuery = z.object({
  page: z.coerce.number().int().positive().optional().default(PAGINATION.DEFAULT_PAGE),
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(PAGINATION.MAX_LIMIT, `limit cannot exceed ${PAGINATION.MAX_LIMIT}`)
    .optional()
    .default(PAGINATION.DEFAULT_LIMIT),
  sortBy: z.string().optional(),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
});

export type PaginationQueryInput = z.infer<typeof paginationQuery>;
