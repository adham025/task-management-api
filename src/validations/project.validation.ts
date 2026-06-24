import { z } from 'zod';
import { ProjectStatus, PROJECT_STATUSES } from '../common/constants';
import { paginationQuery } from './common.validation';

const statusEnum = z.enum(PROJECT_STATUSES as [ProjectStatus, ...ProjectStatus[]], {
  errorMap: () => ({ message: `status must be one of: ${PROJECT_STATUSES.join(', ')}` }),
});

export const createProjectSchema = z
  .object({
    title: z.string().trim().min(1, 'title is required').max(160),
    description: z.string().trim().max(2000).optional(),
    status: statusEnum.optional(),
  })
  .strict();

/** Update: all fields optional, but at least one must be present. */
export const updateProjectSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    status: statusEnum.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

/** List query = pagination + optional status filter. */
export const listProjectsQuery = paginationQuery.extend({
  status: statusEnum.optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuery>;
