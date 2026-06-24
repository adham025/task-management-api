import path from 'path';
import { Application, Request, Response } from 'express';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { env } from '../config/env';

/**
 * Swagger/OpenAPI is the single source of truth for API docs:
 *  - Route handlers carry @openapi JSDoc (the only hand-authored docs).
 *  - This file assembles them into a full OpenAPI 3.0 spec.
 *  - The Postman collection is generated from this spec (npm run export:postman),
 *    so the two can never drift apart.
 */
const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Project & Task Management API',
      version: '1.0.0',
      description:
        'REST API for managing users, projects and tasks with JWT auth and role-based access control.',
    },
    servers: [{ url: env.API_PREFIX, description: 'API v1' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            email: { type: 'string', format: 'email' },
            role: { type: 'string', enum: ['admin', 'member'] },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Project: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['active', 'completed', 'archived'] },
            ownerId: { type: 'string', format: 'uuid' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        Task: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['pending', 'in_progress', 'done'] },
            priority: { type: 'string', enum: ['low', 'medium', 'high'] },
            dueDate: { type: 'string', format: 'date-time', nullable: true },
            projectId: { type: 'string', format: 'uuid' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        RegisterInput: {
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string', example: 'Jane Doe' },
            email: { type: 'string', format: 'email', example: 'jane@example.com' },
            password: { type: 'string', format: 'password', minLength: 8, example: 'supersecret' },
          },
        },
        LoginInput: {
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'jane@example.com' },
            password: { type: 'string', format: 'password', example: 'supersecret' },
          },
        },
        CreateProjectInput: {
          type: 'object',
          required: ['title'],
          properties: {
            title: { type: 'string', example: 'Website Redesign' },
            description: { type: 'string', example: 'Revamp the marketing site' },
            status: { type: 'string', enum: ['active', 'completed', 'archived'] },
          },
        },
        UpdateProjectInput: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['active', 'completed', 'archived'] },
          },
        },
        CreateTaskInput: {
          type: 'object',
          required: ['title'],
          properties: {
            title: { type: 'string', example: 'Design landing page' },
            description: { type: 'string' },
            status: { type: 'string', enum: ['pending', 'in_progress', 'done'] },
            priority: { type: 'string', enum: ['low', 'medium', 'high'] },
            dueDate: { type: 'string', format: 'date-time' },
          },
        },
        UpdateTaskInput: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['pending', 'in_progress', 'done'] },
            priority: { type: 'string', enum: ['low', 'medium', 'high'] },
            dueDate: { type: 'string', format: 'date-time', nullable: true },
          },
        },
        PaginationMeta: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 10 },
            total: { type: 'integer', example: 42 },
            totalPages: { type: 'integer', example: 5 },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                name: { type: 'string', example: 'BadRequestError' },
                message: { type: 'string', example: 'Validation failed' },
                details: { type: 'array', items: { type: 'object' } },
              },
            },
          },
        },
        PaginatedUsers: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'array', items: { $ref: '#/components/schemas/User' } },
            meta: { $ref: '#/components/schemas/PaginationMeta' },
          },
        },
        PaginatedProjects: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'array', items: { $ref: '#/components/schemas/Project' } },
            meta: { $ref: '#/components/schemas/PaginationMeta' },
          },
        },
        PaginatedTasks: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: { type: 'array', items: { $ref: '#/components/schemas/Task' } },
            meta: { $ref: '#/components/schemas/PaginationMeta' },
          },
        },
      },
      parameters: {
        PageParam: {
          in: 'query',
          name: 'page',
          schema: { type: 'integer', minimum: 1, default: 1 },
          description: '1-based page number',
        },
        LimitParam: {
          in: 'query',
          name: 'limit',
          schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 },
          description: 'Items per page (max 100)',
        },
        SortByParam: {
          in: 'query',
          name: 'sortBy',
          schema: { type: 'string' },
          description: 'Field to sort by (whitelisted per resource)',
        },
        OrderParam: {
          in: 'query',
          name: 'order',
          schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' },
        },
      },
      responses: {
        ValidationError: {
          description: 'Validation failed',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
          },
        },
        Unauthorized: {
          description: 'Missing or invalid authentication',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
          },
        },
        Forbidden: {
          description: 'Authenticated but not permitted',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
          },
        },
        NotFound: {
          description: 'Resource not found',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
          },
        },
        Conflict: {
          description: 'Resource already exists',
          content: {
            'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } },
          },
        },
      },
    },
    tags: [
      { name: 'Auth', description: 'Registration & login' },
      { name: 'Users', description: 'Profile & admin user management' },
      { name: 'Projects', description: 'Project CRUD' },
      { name: 'Tasks', description: 'Task CRUD nested under projects' },
    ],
  },
  // Works for both ts-node (src/*.ts) and compiled (dist/*.js) — comments are
  // preserved in dist because tsconfig keeps removeComments: false.
  // Forward slashes are required: the underlying glob treats backslashes as
  // escape characters, which would silently match nothing on Windows.
  apis: [
    path.join(__dirname, '..', 'routes', '*.ts').replace(/\\/g, '/'),
    path.join(__dirname, '..', 'routes', '*.js').replace(/\\/g, '/'),
  ],
};

/** The assembled OpenAPI spec — shared by the UI and the Postman exporter. */
export function getOpenApiSpec(): object {
  return swaggerJsdoc(options);
}

/** Mounts Swagger UI at /api-docs and the raw spec at /api-docs.json. */
export function setupSwagger(app: Application): void {
  const spec = getOpenApiSpec();
  app.get('/api-docs.json', (_req: Request, res: Response) => {
    res.json(spec);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, { explorer: true }));
}
