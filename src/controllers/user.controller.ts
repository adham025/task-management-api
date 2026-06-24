import { Request, Response } from 'express';
import { catchAsync } from '../common/utils/catch-async';
import { sendSuccess } from '../common/utils/response';
import { userService } from '../services/user.service';
import { toPublicUser } from '../services/auth.service';
import { UserRole } from '../common/constants';

/** GET /users/me — the authenticated user's own profile. */
export const getMe = catchAsync(async (req: Request, res: Response) => {
  // req.user is guaranteed by the authenticate middleware.
  const user = await userService.findByIdOrFail(req.user!.id);
  sendSuccess(res, toPublicUser(user));
});

/** GET /users — admin-only, paginated list of all users. */
export const listUsers = catchAsync(async (req: Request, res: Response) => {
  const { data, meta } = await userService.list(req.query);
  sendSuccess(res, data.map(toPublicUser), 200, meta);
});

/** PATCH /users/:id/role — admin-only role change (the only way a role changes). */
export const updateUserRole = catchAsync(async (req: Request, res: Response) => {
  const user = await userService.updateRole(req.params.id, req.body.role as UserRole);
  sendSuccess(res, toPublicUser(user));
});
