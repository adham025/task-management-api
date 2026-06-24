import { ProjectService, Actor } from '../../src/services/project.service';
import { UserRole } from '../../src/common/constants';
import { ForbiddenError, NotFoundError } from '../../src/common/errors';
import { Project } from '../../src/entities/project.entity';

function makeRepoMock() {
  return {
    findOne: jest.fn(),
    findAndCount: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  };
}

const member: Actor = { id: 'owner-1', role: UserRole.MEMBER };
const otherMember: Actor = { id: 'owner-2', role: UserRole.MEMBER };
const admin: Actor = { id: 'admin-1', role: UserRole.ADMIN };

function buildProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'p1',
    title: 'Demo',
    description: null,
    status: 'active',
    ownerId: 'owner-1',
    owner: undefined as never,
    tasks: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Project;
}

describe('ProjectService.findAccessibleOrFail (ownership rules)', () => {
  it('throws 404 when the project does not exist', async () => {
    const repo = makeRepoMock();
    repo.findOne.mockResolvedValue(null);
    const service = new ProjectService(repo as never);

    await expect(service.findAccessibleOrFail(member, 'missing')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('throws 403 when a member accesses a project they do not own', async () => {
    const repo = makeRepoMock();
    repo.findOne.mockResolvedValue(buildProject({ ownerId: 'owner-1' }));
    const service = new ProjectService(repo as never);

    await expect(service.findAccessibleOrFail(otherMember, 'p1')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('allows the owner to access their own project', async () => {
    const repo = makeRepoMock();
    const project = buildProject({ ownerId: 'owner-1' });
    repo.findOne.mockResolvedValue(project);
    const service = new ProjectService(repo as never);

    await expect(service.findAccessibleOrFail(member, 'p1')).resolves.toBe(project);
  });

  it('allows an admin to access any project', async () => {
    const repo = makeRepoMock();
    const project = buildProject({ ownerId: 'someone-else' });
    repo.findOne.mockResolvedValue(project);
    const service = new ProjectService(repo as never);

    await expect(service.findAccessibleOrFail(admin, 'p1')).resolves.toBe(project);
  });
});

describe('ProjectService.create', () => {
  it('stamps the project with the actor as owner', async () => {
    const repo = makeRepoMock();
    repo.create.mockImplementation((d) => d);
    repo.save.mockImplementation(async (d) => ({ id: 'p9', ...d }));
    const service = new ProjectService(repo as never);

    const created = await service.create(member, { title: 'New' });

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'New', ownerId: 'owner-1' }),
    );
    expect(created.id).toBe('p9');
  });
});

describe('ProjectService.list', () => {
  it('returns data scoped to the owner with correct pagination meta', async () => {
    const repo = makeRepoMock();
    repo.findAndCount.mockResolvedValue([[buildProject(), buildProject()], 12]);
    const service = new ProjectService(repo as never);

    const { data, meta } = await service.list(member, { page: 2, limit: 5, order: 'desc' });

    expect(data).toHaveLength(2);
    expect(meta).toEqual({ page: 2, limit: 5, total: 12, totalPages: 3 });
    // scoped to owner
    expect(repo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ ownerId: 'owner-1' }) }),
    );
  });
});
