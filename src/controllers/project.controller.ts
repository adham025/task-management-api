import { Request, Response } from 'express';
import { catchAsync } from '../common/utils/catch-async';
import { sendSuccess } from '../common/utils/response';
import { projectService, Actor } from '../services/project.service';
import { ListProjectsQuery } from '../validations/project.validation';

/** Pulls the authenticated principal off the request (guaranteed by authenticate). */
const actorOf = (req: Request): Actor => req.user!;

export const createProject = catchAsync(async (req: Request, res: Response) => {
  const project = await projectService.create(actorOf(req), req.body);
  sendSuccess(res, project, 201);
});

export const listProjects = catchAsync(async (req: Request, res: Response) => {
  // req.query was validated/coerced by the validate middleware.
  const query = req.query as unknown as ListProjectsQuery;
  const { data, meta } = await projectService.list(actorOf(req), query);
  sendSuccess(res, data, 200, meta);
});

export const getProject = catchAsync(async (req: Request, res: Response) => {
  const project = await projectService.getById(actorOf(req), req.params.id);
  sendSuccess(res, project);
});

export const updateProject = catchAsync(async (req: Request, res: Response) => {
  const project = await projectService.update(actorOf(req), req.params.id, req.body);
  sendSuccess(res, project);
});

export const deleteProject = catchAsync(async (req: Request, res: Response) => {
  await projectService.remove(actorOf(req), req.params.id);
  res.status(204).send();
});
