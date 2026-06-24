import { Repository } from 'typeorm';
import { AppDataSource } from '../config/data-source';
import { Task } from '../entities/task.entity';
import { NotFoundError } from '../common/errors';
import {
  buildPaginationMeta,
  parsePagination,
} from '../common/utils/pagination';
import { PaginationMeta } from '../common/utils/response';
import { Actor, ProjectService, projectService } from './project.service';
import {
  CreateTaskInput,
  ListTasksQuery,
  UpdateTaskInput,
} from '../validations/task.validation';

const TASK_SORT_FIELDS = ['createdAt', 'updatedAt', 'title', 'status', 'priority', 'dueDate'] as const;

/**
 * Task business logic. Every method first verifies the actor can access the
 * parent project (delegating to ProjectService so the ownership rule lives in
 * exactly one place), then operates only within that project's scope.
 */
export class TaskService {
  // Lazy repo resolution — see UserService for rationale.
  constructor(
    private readonly injectedRepo?: Repository<Task>,
    private readonly projects: ProjectService = projectService,
  ) {}

  private get repo(): Repository<Task> {
    return this.injectedRepo ?? AppDataSource.getRepository(Task);
  }

  async create(actor: Actor, projectId: string, input: CreateTaskInput): Promise<Task> {
    await this.projects.findAccessibleOrFail(actor, projectId);
    const task = this.repo.create({
      title: input.title,
      description: input.description ?? null,
      status: input.status,
      priority: input.priority,
      dueDate: input.dueDate ?? null,
      projectId,
    });
    return this.repo.save(task);
  }

  async list(
    actor: Actor,
    projectId: string,
    query: ListTasksQuery,
  ): Promise<{ data: Task[]; meta: PaginationMeta }> {
    await this.projects.findAccessibleOrFail(actor, projectId);
    const { page, limit, skip, sortBy, order } = parsePagination(query, TASK_SORT_FIELDS);

    const [data, total] = await this.repo.findAndCount({
      where: {
        projectId,
        ...(query.status ? { status: query.status } : {}),
        ...(query.priority ? { priority: query.priority } : {}),
      },
      order: { [sortBy]: order },
      skip,
      take: limit,
    });

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  /** Loads a task ensuring it belongs to a project the actor can access. */
  async findInProjectOrFail(actor: Actor, projectId: string, taskId: string): Promise<Task> {
    await this.projects.findAccessibleOrFail(actor, projectId);
    const task = await this.repo.findOne({ where: { id: taskId, projectId } });
    if (!task) {
      throw new NotFoundError('Task not found in this project');
    }
    return task;
  }

  getById(actor: Actor, projectId: string, taskId: string): Promise<Task> {
    return this.findInProjectOrFail(actor, projectId, taskId);
  }

  async update(
    actor: Actor,
    projectId: string,
    taskId: string,
    input: UpdateTaskInput,
  ): Promise<Task> {
    const task = await this.findInProjectOrFail(actor, projectId, taskId);
    Object.assign(task, input);
    return this.repo.save(task);
  }

  async remove(actor: Actor, projectId: string, taskId: string): Promise<void> {
    const task = await this.findInProjectOrFail(actor, projectId, taskId);
    await this.repo.remove(task);
  }
}

export const taskService = new TaskService();
