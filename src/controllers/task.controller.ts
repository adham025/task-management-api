import { Request, Response } from 'express';
import { catchAsync } from '../common/utils/catch-async';
import { sendSuccess } from '../common/utils/response';
import { taskService } from '../services/task.service';
import { Actor } from '../services/project.service';
import { ListTasksQuery } from '../validations/task.validation';

const actorOf = (req: Request): Actor => req.user!;

export const createTask = catchAsync(async (req: Request, res: Response) => {
  const task = await taskService.create(actorOf(req), req.params.projectId, req.body);
  sendSuccess(res, task, 201);
});

export const listTasks = catchAsync(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListTasksQuery;
  const { data, meta } = await taskService.list(actorOf(req), req.params.projectId, query);
  sendSuccess(res, data, 200, meta);
});

export const getTask = catchAsync(async (req: Request, res: Response) => {
  const task = await taskService.getById(actorOf(req), req.params.projectId, req.params.id);
  sendSuccess(res, task);
});

export const updateTask = catchAsync(async (req: Request, res: Response) => {
  const task = await taskService.update(
    actorOf(req),
    req.params.projectId,
    req.params.id,
    req.body,
  );
  sendSuccess(res, task);
});

export const deleteTask = catchAsync(async (req: Request, res: Response) => {
  await taskService.remove(actorOf(req), req.params.projectId, req.params.id);
  res.status(204).send();
});
