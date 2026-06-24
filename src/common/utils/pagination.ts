import { PAGINATION } from '../constants';
import { PaginationMeta } from './response';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  order: 'ASC' | 'DESC';
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  order?: 'asc' | 'desc';
}

/**
 * Normalizes already-validated pagination query params into the values TypeORM
 * needs (skip/take/order). Consumed identically by every paginated service.
 *
 * `allowedSortFields` whitelists which columns can be sorted on, so a client
 * can never inject an arbitrary column name into the ORDER BY clause.
 */
export function parsePagination(
  query: PaginationQuery,
  allowedSortFields: readonly string[],
  defaultSortBy = 'createdAt',
): PaginationParams {
  const page = query.page && query.page > 0 ? query.page : PAGINATION.DEFAULT_PAGE;
  const rawLimit = query.limit && query.limit > 0 ? query.limit : PAGINATION.DEFAULT_LIMIT;
  const limit = Math.min(rawLimit, PAGINATION.MAX_LIMIT);

  const sortBy =
    query.sortBy && allowedSortFields.includes(query.sortBy) ? query.sortBy : defaultSortBy;
  const order: 'ASC' | 'DESC' = query.order === 'asc' ? 'ASC' : 'DESC';

  return { page, limit, skip: (page - 1) * limit, sortBy, order };
}

/** Builds the pagination meta block returned alongside list `data`. */
export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  return {
    page,
    limit,
    total,
    totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
  };
}
