import { z } from 'zod';
import { UserRole, USER_ROLES } from '../common/constants';

/** Body for the admin-only role-change endpoint. */
export const updateRoleSchema = z
  .object({
    role: z.enum(USER_ROLES as [UserRole, ...UserRole[]], {
      errorMap: () => ({ message: `role must be one of: ${USER_ROLES.join(', ')}` }),
    }),
  })
  .strict();

export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
