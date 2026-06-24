import { Repository } from 'typeorm';
import { AppDataSource } from '../config/data-source';
import { Project } from '../entities/project.entity';
import { UserRole } from '../common/constants';
import { ForbiddenError, NotFoundError } from '../common/errors';
import {
  buildPaginationMeta,
  parsePagination,
} from '../common/utils/pagination';
import { PaginationMeta } from '../common/utils/response';
import {
  CreateProjectInput,
  ListProjectsQuery,
  UpdateProjectInput,
} from '../validations/project.validation';

/** The authenticated principal, as attached to req.user. */
export interface Actor {
  id: string;
  role: UserRole;
}

const PROJECT_SORT_FIELDS = ['createdAt', 'updatedAt', 'title', 'status'] as const;

/**
 * Project business logic, including ownership enforcement. Ownership checks live
 * here (not in middleware) because they require loading the resource first.
 */
export class ProjectService {
  // Lazy repo resolution — see UserService for rationale.
  constructor(private readonly injectedRepo?: Repository<Project>) {}

  private get repo(): Repository<Project> {
    return this.injectedRepo ?? AppDataSource.getRepository(Project);
  }

  create(actor: Actor, input: CreateProjectInput): Promise<Project> {
    const project = this.repo.create({
      title: input.title,
      description: input.description ?? null,
      status: input.status,
      ownerId: actor.id,
    });
    return this.repo.save(project);
  }

  /** Lists the actor's own projects, paginated and optionally status-filtered. */
  async list(
    actor: Actor,
    query: ListProjectsQuery,
  ): Promise<{ data: Project[]; meta: PaginationMeta }> {
    const { page, limit, skip, sortBy, order } = parsePagination(query, PROJECT_SORT_FIELDS);

    const [data, total] = await this.repo.findAndCount({
      where: {
        ownerId: actor.id,
        ...(query.status ? { status: query.status } : {}),
      },
      order: { [sortBy]: order },
      skip,
      take: limit,
    });

    return { data, meta: buildPaginationMeta(total, page, limit) };
  }

  /**
   * Loads a project and enforces access: 404 if it doesn't exist, 403 if it
   * exists but the actor is neither its owner nor an admin. Reused by get/
   * update/delete and by the task service for project-scoping.
   */
  async findAccessibleOrFail(actor: Actor, id: string): Promise<Project> {
    const project = await this.repo.findOne({ where: { id } });
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.ownerId !== actor.id && actor.role !== UserRole.ADMIN) {
      throw new ForbiddenError('You do not have access to this project');
    }
    return project;
  }

  getById(actor: Actor, id: string): Promise<Project> {
    return this.findAccessibleOrFail(actor, id);
  }

  async update(actor: Actor, id: string, input: UpdateProjectInput): Promise<Project> {
    const project = await this.findAccessibleOrFail(actor, id);
    Object.assign(project, input);
    return this.repo.save(project);
  }

  async remove(actor: Actor, id: string): Promise<void> {
    const project = await this.findAccessibleOrFail(actor, id);
    await this.repo.remove(project); // cascades to tasks via FK
  }
}

export const projectService = new ProjectService();
