import { TaskService } from '../../src/services/task.service';
import { Actor } from '../../src/services/project.service';
import { UserRole } from '../../src/common/constants';
import { ForbiddenError, NotFoundError } from '../../src/common/errors';

function makeRepoMock() {
  return {
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };
}

const actor: Actor = { id: 'owner-1', role: UserRole.MEMBER };

describe('TaskService project-scoping', () => {
  it('refuses to create a task when the parent project is not accessible (403 bubbles up)', async () => {
    const repo = makeRepoMock();
    const projects = {
      findAccessibleOrFail: jest.fn().mockRejectedValue(new ForbiddenError()),
    };
    const service = new TaskService(repo as never, projects as never);

    await expect(
      service.create(actor, 'p1', { title: 'New task' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('creates a task scoped to the project once access is granted', async () => {
    const repo = makeRepoMock();
    repo.create.mockImplementation((d) => d);
    repo.save.mockImplementation(async (d) => ({ id: 't1', ...d }));
    const projects = { findAccessibleOrFail: jest.fn().mockResolvedValue({ id: 'p1' }) };
    const service = new TaskService(repo as never, projects as never);

    const task = await service.create(actor, 'p1', { title: 'New task' });

    expect(projects.findAccessibleOrFail).toHaveBeenCalledWith(actor, 'p1');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'New task', projectId: 'p1' }),
    );
    expect(task.id).toBe('t1');
  });

  it('throws 404 when the task is not found within the project', async () => {
    const repo = makeRepoMock();
    repo.findOne.mockResolvedValue(null);
    const projects = { findAccessibleOrFail: jest.fn().mockResolvedValue({ id: 'p1' }) };
    const service = new TaskService(repo as never, projects as never);

    await expect(
      service.findInProjectOrFail(actor, 'p1', 'missing'),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('filters list queries by project, status and priority', async () => {
    const repo = makeRepoMock();
    repo.findAndCount.mockResolvedValue([[], 0]);
    const projects = { findAccessibleOrFail: jest.fn().mockResolvedValue({ id: 'p1' }) };
    const service = new TaskService(repo as never, projects as never);

    await service.list(actor, 'p1', {
      page: 1,
      limit: 10,
      order: 'desc',
      status: 'pending',
      priority: 'high',
    });

    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          projectId: 'p1',
          status: 'pending',
          priority: 'high',
        }),
      }),
    );
  });
});
