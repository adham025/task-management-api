import { Request, Response } from 'express';
import { catchAsync } from '../common/utils/catch-async';
import { sendSuccess } from '../common/utils/response';
import { authService } from '../services/auth.service';

/**
 * Thin controllers: parse input (already validated by middleware), call the
 * service, send the response. No business logic, no try/catch.
 */
export const register = catchAsync(async (req: Request, res: Response) => {
  const user = await authService.register(req.body);
  sendSuccess(res, user, 201);
});

export const login = catchAsync(async (req: Request, res: Response) => {
  const result = await authService.login(req.body);
  sendSuccess(res, result, 200);
});
