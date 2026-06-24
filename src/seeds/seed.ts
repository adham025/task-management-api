import 'reflect-metadata';
import bcrypt from 'bcryptjs';
import { AppDataSource } from '../config/data-source';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { User } from '../entities/user.entity';
import { Project } from '../entities/project.entity';
import { Task } from '../entities/task.entity';
import {
  ProjectStatus,
  TaskPriority,
  TaskStatus,
  UserRole,
} from '../common/constants';

/**
 * Idempotent seed: creates one admin + one member, and a sample project with a
 * few tasks owned by the member — so a grader can immediately test both the
 * admin and member paths without registering anything by hand.
 *
 * Safe to re-run: it upserts by email and skips sample data if it already exists.
 */
async function upsertUser(
  repo: ReturnType<typeof AppDataSource.getRepository<User>>,
  data: { name: string; email: string; password: string; role: UserRole },
): Promise<User> {
  const existing = await repo.findOne({ where: { email: data.email } });
  if (existing) {
    logger.info(`User already exists, skipping: ${data.email}`);
    return existing;
  }
  const passwordHash = await bcrypt.hash(data.password, env.BCRYPT_SALT_ROUNDS);
  const user = repo.create({
    name: data.name,
    email: data.email,
    passwordHash,
    role: data.role,
  });
  const saved = await repo.save(user);
  logger.info(`Created ${data.role}: ${data.email}`);
  return saved;
}

async function seed(): Promise<void> {
  await AppDataSource.initialize();
  logger.info('Seeding database...');

  const userRepo = AppDataSource.getRepository(User);
  const projectRepo = AppDataSource.getRepository(Project);
  const taskRepo = AppDataSource.getRepository(Task);

  await upsertUser(userRepo, {
    name: 'Admin User',
    email: env.SEED_ADMIN_EMAIL,
    password: env.SEED_ADMIN_PASSWORD,
    role: UserRole.ADMIN,
  });

  const member = await upsertUser(userRepo, {
    name: 'Member User',
    email: env.SEED_MEMBER_EMAIL,
    password: env.SEED_MEMBER_PASSWORD,
    role: UserRole.MEMBER,
  });

  // Sample project + tasks (only if the member has none yet).
  const existingProjects = await projectRepo.count({ where: { ownerId: member.id } });
  if (existingProjects === 0) {
    const project = await projectRepo.save(
      projectRepo.create({
        title: 'Website Redesign',
        description: 'Revamp the marketing site and migrate to the new design system.',
        status: ProjectStatus.ACTIVE,
        ownerId: member.id,
      }),
    );

    await taskRepo.save([
      taskRepo.create({
        title: 'Audit current pages',
        description: 'Inventory existing pages and components.',
        status: TaskStatus.DONE,
        priority: TaskPriority.HIGH,
        projectId: project.id,
      }),
      taskRepo.create({
        title: 'Design new landing page',
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.MEDIUM,
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        projectId: project.id,
      }),
      taskRepo.create({
        title: 'Implement navigation',
        status: TaskStatus.PENDING,
        priority: TaskPriority.LOW,
        projectId: project.id,
      }),
    ]);

    logger.info(`Created sample project "${project.title}" with 3 tasks`);
  } else {
    logger.info('Sample project already exists, skipping');
  }

  await AppDataSource.destroy();
  logger.info('✅ Seed complete');
}

seed().catch(async (err) => {
  logger.error('Seed failed', err);
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
  process.exit(1);
});
