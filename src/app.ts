import 'reflect-metadata';
import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env';
import { apiRouter } from './routes';
import { notFound } from './middlewares/notFound.middleware';
import { errorHandler } from './middlewares/error.middleware';
import { setupSwagger } from './docs/swagger';

/**
 * Builds and configures the Express application. Kept separate from server.ts
 * (which owns the DB connection + listen) so the app can be imported directly
 * by supertest in integration tests without opening a port.
 */
export function createApp(): Application {
  const app = express();

  // Security & parsing middleware.
  app.use(helmet());
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Liveness probe (also used by Docker healthcheck-style checks).
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ success: true, data: { status: 'ok', uptime: process.uptime() } });
  });

  // API documentation (Swagger UI + raw OpenAPI JSON).
  setupSwagger(app);

  // Versioned API routes.
  app.use(env.API_PREFIX, apiRouter);

  // 404 + centralized error handler must be mounted LAST, in this order.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
