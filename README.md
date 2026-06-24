# Project & Task Management REST API

A production-style REST API for managing **users, projects and tasks**, built with **Node.js, TypeScript, Express and PostgreSQL (TypeORM)**. It features JWT authentication, role-based access control, request validation, centralized error handling, pagination/filtering, Swagger documentation, a generated Postman collection, Docker Compose, and a Jest test suite.

---

## Table of contents

- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Quick start (Docker)](#quick-start-docker)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Authentication & RBAC](#authentication--rbac)
- [Validation & error handling](#validation--error-handling)
- [Pagination, sorting & filtering](#pagination-sorting--filtering)
- [API documentation (Swagger + Postman)](#api-documentation-swagger--postman)
- [Testing](#testing)
- [Design decisions](#design-decisions)

---

## Tech stack

| Concern        | Choice                                            |
| -------------- | ------------------------------------------------- |
| Language       | TypeScript (strict mode)                          |
| Runtime        | Node.js 18+                                        |
| Framework      | Express                                           |
| Database / ORM | PostgreSQL + TypeORM (migrations, no `synchronize`)|
| Validation     | Zod                                               |
| Auth           | JWT (`jsonwebtoken`) + `bcryptjs`                 |
| Docs           | Swagger (OpenAPI 3) → generated Postman collection |
| Tests          | Jest + ts-jest + supertest                        |
| Container      | Multi-stage Dockerfile + Docker Compose           |

## Architecture

The codebase follows a strict **`routes → controllers → services → models (entities)`** layering, with cross-cutting concerns (auth, validation, errors, pagination) implemented **once** as middleware/utilities and reused everywhere:

```
HTTP request
   │
   ▼
routes/         ── declare endpoints, attach middleware (auth, rbac, validate), Swagger JSDoc
   │
   ▼
middlewares/    ── authenticate · authorize(role) · validate(schema) · error handler
   │
   ▼
controllers/    ── thin: parse req → call service → send response (no business logic, no try/catch)
   │
   ▼
services/       ── business logic: hashing, JWT, ownership checks, pagination, persistence
   │
   ▼
entities/       ── TypeORM models (users, projects, tasks)
```

Key reuse points (written once, imported everywhere):

- **`config/env.ts`** — the only place `process.env` is read; validated with Zod into a typed `env`.
- **`middlewares/auth.middleware.ts`** + **`rbac.middleware.ts`** — the only places a token / role is checked.
- **`middlewares/validate.middleware.ts`** — generic Zod validator for body/params/query.
- **`common/errors/*`** + **`error.middleware.ts`** + **`catch-async.ts`** — the only error path.
- **`common/utils/pagination.ts`** + **`response.ts`** — shared pagination + response envelope.
- **`common/constants.ts`** — all roles/statuses/priorities as typed constants (no magic strings).

## Project structure

```
src/
├── config/        env (zod), data-source (TypeORM), logger
├── entities/      user, project, task
├── routes/        auth, user, project, task (+ index) — with Swagger JSDoc
├── controllers/   thin request→service→response handlers
├── services/      auth, user, project, task — all business logic
├── validations/   zod schemas (auth, user, project, task, common)
├── middlewares/   auth, rbac, validate, error, notFound
├── common/
│   ├── errors/    ApiError + typed subclasses
│   └── utils/     catchAsync, jwt, pagination, response
├── migrations/    InitSchema
├── seeds/         seed.ts (admin + member + sample data)
├── docs/          swagger.ts
├── app.ts         express app (importable by tests)
└── server.ts      entrypoint (DB connect + listen + graceful shutdown)
tests/
├── unit/          auth/project/task services + shared utils
└── integration/   auth flow (register → login → protected route)
scripts/
└── export-postman.ts
```

## Quick start (Docker)

The fastest way to a working stack (API + PostgreSQL):

```bash
cp .env.example .env       # adjust secrets if you like
docker compose up --build
```

This will:

1. Start PostgreSQL with a healthcheck and a named volume for persistence.
2. Build the API image (multi-stage, runs as non-root) and wait for the DB to be healthy.
3. Run pending **migrations automatically** on boot (`DB_RUN_MIGRATIONS=true`).

Then:

- API base URL: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/api-docs`
- Health check: `http://localhost:3000/health`

Seed demo data (one admin + one member + a sample project/tasks):

```bash
docker compose exec api node dist/seeds/seed.js
```

## Local development

Prerequisites: Node.js 18+ and a running PostgreSQL (local or `docker compose up postgres`).

```bash
npm install
cp .env.example .env        # set DB_HOST=localhost
npm run migration:run       # create the schema
npm run seed                # optional: admin + member + sample data
npm run dev                 # start with hot reload
```

Useful scripts:

| Script                      | Purpose                                            |
| --------------------------- | -------------------------------------------------- |
| `npm run dev`               | Hot-reloading dev server (ts-node-dev)             |
| `npm run build`             | Compile TypeScript to `dist/`                      |
| `npm start`                 | Run the compiled server                            |
| `npm run typecheck`         | Type-check without emitting                        |
| `npm run lint`              | ESLint                                             |
| `npm test`                  | Run the Jest suite                                 |
| `npm run test:cov`          | Tests with coverage                                |
| `npm run migration:run`     | Apply migrations                                   |
| `npm run migration:revert`  | Revert the last migration                          |
| `npm run seed`              | Seed admin/member + sample data                    |
| `npm run export:postman`    | Regenerate the Postman collection from Swagger     |

## Environment variables

All variables are validated at startup (`src/config/env.ts`); the app refuses to boot if any are invalid. See `.env.example` for the full list.

| Variable             | Default                | Notes                                            |
| -------------------- | ---------------------- | ------------------------------------------------ |
| `NODE_ENV`           | `development`          | `development` \| `test` \| `production`          |
| `PORT`               | `3000`                 |                                                  |
| `API_PREFIX`         | `/api/v1`              |                                                  |
| `DB_HOST`            | —                      | `localhost` locally, `postgres` in Docker        |
| `DB_PORT`            | `5432`                 |                                                  |
| `DB_USERNAME`        | —                      |                                                  |
| `DB_PASSWORD`        | —                      |                                                  |
| `DB_NAME`            | —                      |                                                  |
| `DB_RUN_MIGRATIONS`  | `false`                | Run migrations on boot (Compose sets `true`)     |
| `JWT_SECRET`         | —                      | Min 16 chars                                      |
| `JWT_EXPIRES_IN`     | `1d`                   |                                                  |
| `BCRYPT_SALT_ROUNDS` | `10`                   |                                                  |

## API reference

Base URL: `/api/v1`. All responses use a consistent envelope:

```jsonc
// success
{ "success": true, "data": { /* ... */ }, "meta": { /* lists only */ } }
// error
{ "success": false, "error": { "name": "BadRequestError", "message": "...", "details": [ /* ... */ ] } }
```

### Auth — `/auth` (public)

| Method | Path        | Body                       | Result                          |
| ------ | ----------- | -------------------------- | ------------------------------- |
| POST   | `/register` | `name, email, password`    | `201` + created user (member)   |
| POST   | `/login`    | `email, password`          | `200` + `{ user, token }`       |

### Users — `/users` (JWT required)

| Method | Path          | Access | Result                          |
| ------ | ------------- | ------ | ------------------------------- |
| GET    | `/me`         | any    | Own profile                     |
| GET    | `/`           | admin  | Paginated list of all users     |
| PATCH  | `/:id/role`   | admin  | Change a user's role            |

### Projects — `/projects` (JWT required, scoped to the caller)

| Method | Path     | Result                                                       |
| ------ | -------- | ------------------------------------------------------------ |
| POST   | `/`      | Create a project (owned by caller)                           |
| GET    | `/`      | List own projects — paginated, `?status=` filter, sortable   |
| GET    | `/:id`   | Get one (404 if missing, 403 if not owner/admin)             |
| PATCH  | `/:id`   | Update                                                       |
| DELETE | `/:id`   | Delete (cascades to tasks)                                   |

### Tasks — `/projects/:projectId/tasks` (JWT required)

| Method | Path     | Result                                                            |
| ------ | -------- | ---------------------------------------------------------------- |
| POST   | `/`      | Create a task under the project (must have project access)       |
| GET    | `/`      | List tasks — paginated, `?status=` / `?priority=` filters        |
| GET    | `/:id`   | Get one                                                          |
| PATCH  | `/:id`   | Update (including status transitions)                            |
| DELETE | `/:id`   | Delete                                                           |

### Example

```bash
# Register
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Jane","email":"jane@example.com","password":"supersecret"}'

# Login → capture token
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"jane@example.com","password":"supersecret"}' | jq -r .data.token)

# Create a project
curl -X POST http://localhost:3000/api/v1/projects \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Website Redesign"}'

# List tasks filtered + paginated
curl "http://localhost:3000/api/v1/projects/$PID/tasks?status=pending&priority=high&page=1&limit=10" \
  -H "Authorization: Bearer $TOKEN"
```

## Authentication & RBAC

- **JWT**: `login` returns a signed token; protected routes require `Authorization: Bearer <token>`. `auth.middleware` verifies it and attaches `req.user = { id, role }`.
- **Roles**: `admin` and `member`. `rbac.middleware`'s `authorize('admin')` gates admin-only routes (`GET /users`, `PATCH /users/:id/role`).
- **Ownership**: project/task ownership is enforced in the **service layer** (it requires loading the resource first) — a member can only touch their own projects/tasks; an admin can access any.
- **Passwords**: hashed with bcrypt; the `password_hash` column is `select: false` so it never leaves the DB by accident, and is stripped from every API response.
- **Privilege-escalation guard**: the register schema is `.strict()` and has **no `role` field** — a client cannot self-register as admin. Every new account is hard-coded to `member`, and roles change **only** through the admin-gated `PATCH /users/:id/role` endpoint.

## Validation & error handling

- Every mutating route validates `body`/`params`/`query` against a Zod schema via `validate.middleware` before reaching the controller; invalid input returns `400` with a structured `details` array.
- Controllers contain **no `try/catch`** — `catchAsync` forwards any thrown/rejected error to the centralized `error.middleware`, which maps known `ApiError` subclasses to status codes (400/401/403/404/409), converts Postgres unique violations to `409`, and never leaks stack traces in production.

## Pagination, sorting & filtering

List endpoints accept `?page`, `?limit`, `?sortBy`, `?order` plus resource-specific filters (`status`, `priority`). `limit` is **capped at 100** to prevent unbounded page sizes, and `sortBy` is **whitelisted per resource** to prevent ORDER BY injection. Every list response includes:

```json
{ "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }
```

## API documentation (Swagger + Postman)

- **Swagger UI**: `http://localhost:3000/api-docs` — raw spec at `/api-docs.json`.
- Route JSDoc is the single authored source of truth. The **Postman collection is generated** from the OpenAPI spec:

  ```bash
  npm run export:postman   # writes postman_collection.json + postman_environment.json
  ```

  The generated collection includes a `{{baseUrl}}` variable and a test script on **Login** that auto-saves the JWT into `{{token}}`, so every authenticated request works after logging in once.

## Testing

```bash
npm test            # unit + integration
npm run test:cov    # with coverage
```

- **Unit tests** (no DB): auth/project/task services with a mocked repository, covering happy paths and the failure paths that matter — `400` validation, `401` auth, `403` ownership/role, `404` not-found — plus the shared `pagination`/`jwt`/`catchAsync` utilities.
- **Integration test** (supertest): the full `register → login → protected route` flow, including the `401` and `403` paths and the privilege-escalation guard. It runs against a real Postgres if one is reachable and **skips gracefully** otherwise, so `npm test` stays green either way.

## Local CI (git hooks)

Quality gates run **locally** via git hooks (committed under `.githooks/`), so the
full suite executes on your machine and consumes **zero** hosted-CI minutes. They
activate automatically after `npm install` (a `prepare` script points
`core.hooksPath` at `.githooks/`).

| Hook         | Runs                                   | When            |
| ------------ | -------------------------------------- | --------------- |
| `pre-commit` | `typecheck` + `lint`                   | before a commit |
| `pre-push`   | `typecheck` + `lint` + `test` + `build`| before a push   |

Run the same full gate manually at any time:

```bash
npm run ci      # typecheck → lint → test → build
```

If hooks didn't activate (e.g. older clone), enable them once with:

```bash
git config core.hooksPath .githooks
```

## Design decisions

- **TypeORM migrations, never `synchronize`** — schema changes are explicit, reviewable, and safe for production.
- **`bcryptjs` over `bcrypt`** — pure-JS, so no native build step; identical hashing, far more portable in Docker/CI on any platform.
- **Stateless JWT** carrying `{ sub, role }` — the middleware authorizes without a per-request DB lookup. Tokens are short-lived and roles only change through the gated admin endpoint, making this a sound trade-off.
- **Ownership checks in services, not middleware** — they need the resource loaded first, and keeping them in one service method (`findAccessibleOrFail`) means projects and tasks share exactly one access rule.
- **Thin controllers / fat services** — all logic lives in services, so it is unit-testable without the HTTP layer and reusable (e.g. by the seed script).
- **Single response envelope + single error path** — predictable, consistent API surface with no per-controller drift.
```
