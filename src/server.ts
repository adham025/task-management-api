import 'reflect-metadata';
import { createApp } from './app';
import { AppDataSource } from './config/data-source';
import { env } from './config/env';
import { logger } from './config/logger';

/**
 * Process entrypoint: initialize the DB connection (optionally running pending
 * migrations), then start the HTTP server. Handles graceful shutdown so the
 * pool is closed cleanly on SIGINT/SIGTERM (important inside Docker).
 */
async function bootstrap(): Promise<void> {
  await AppDataSource.initialize();
  logger.info('Database connection established');

  if (env.DB_RUN_MIGRATIONS) {
    await AppDataSource.runMigrations();
    logger.info('Database migrations applied');
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}${env.API_PREFIX}`);
    logger.info(`Swagger UI at http://localhost:${env.PORT}/api-docs`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received — shutting down gracefully`);
    server.close(async () => {
      await AppDataSource.destroy();
      logger.info('Closed DB connection and HTTP server');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Fatal error during startup', err);
  process.exit(1);
});
