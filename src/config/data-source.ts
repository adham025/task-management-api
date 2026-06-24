import path from 'path';
import { DataSource } from 'typeorm';
import { env, isProd } from './env';
import { User } from '../entities/user.entity';
import { Project } from '../entities/project.entity';
import { Task } from '../entities/task.entity';

/**
 * Single TypeORM DataSource used by the app, the CLI (migrations) and tests.
 * `synchronize` is always false — schema changes go through migrations only,
 * which is the production-safe path.
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  host: env.DB_HOST,
  port: env.DB_PORT,
  username: env.DB_USERNAME,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  synchronize: false,
  logging: isProd ? ['error'] : ['error', 'warn'],
  entities: [User, Project, Task],
  // Glob works for both ts-node (src) and compiled (dist) thanks to the ext.
  migrations: [path.join(__dirname, '..', 'migrations', '*.{ts,js}')],
});
