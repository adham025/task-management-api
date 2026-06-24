import { z } from 'zod';
import {
  TaskPriority,
  TASK_PRIORITIES,
  TaskStatus,
  TASK_STATUSES,
} from '../common/constants';
import { paginationQuery } from './common.validation';

const statusEnum = z.enum(TASK_STATUSES as [TaskStatus, ...TaskStatus[]], {
  errorMap: () => ({ message: `status must be one of: ${TASK_STATUSES.join(', ')}` }),
});
const priorityEnum = z.enum(TASK_PRIORITIES as [TaskPriority, ...TaskPriority[]], {
  errorMap: () => ({ message: `priority must be one of: ${TASK_PRIORITIES.join(', ')}` }),
});

// Accept an ISO date string and coerce to a Date; reject invalid dates.
const dueDate = z.coerce.date({ invalid_type_error: 'dueDate must be a valid date' });

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'title is required').max(160),
    description: z.string().trim().max(2000).optional(),
    status: statusEnum.optional(),
    priority: priorityEnum.optional(),
    dueDate: dueDate.optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    status: statusEnum.optional(),
    priority: priorityEnum.optional(),
    dueDate: dueDate.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

/** List query = pagination + optional status/priority filters. */
export const listTasksQuery = paginationQuery.extend({
  status: statusEnum.optional(),
  priority: priorityEnum.optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuery>;
