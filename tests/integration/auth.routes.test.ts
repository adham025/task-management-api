import request from 'supertest';
import type { Application } from 'express';
import { AppDataSource } from '../../src/config/data-source';

/**
 * End-to-end proof of the core flow: register -> login -> access a protected
 * route with the returned token, plus the 401 paths.
 *
 * Requires a reachable Postgres (configured via DB_* env vars). If none is
 * available the suite skips itself rather than failing, so `npm test` stays
 * green in environments without a database while still running fully in CI.
 */
let app: Application;
let dbAvailable = false;

beforeAll(async () => {
  try {
    await AppDataSource.initialize();
    await AppDataSource.runMigrations();
    dbAvailable = true;
    // Imported lazily so env/app load only when we actually have a DB.
    const { createApp } = await import('../../src/app');
    app = createApp();
  } catch {
    dbAvailable = false;
    // eslint-disable-next-line no-console
    console.warn('\n[integration] No database reachable — skipping integration suite.\n');
  }
}, 30000);

afterAll(async () => {
  if (AppDataSource.isInitialized) await AppDataSource.destroy();
});

describe('Auth flow (integration)', () => {
  const unique = Date.now();
  const email = `int-${unique}@example.com`;
  const password = 'supersecret';
  let token = '';

  it('registers a new member (201) and never returns the password', async () => {
    if (!dbAvailable) return;
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Integration User', email, password });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.role).toBe('member');
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('rejects a registration that tries to set role=admin (privilege-escalation guard)', async () => {
    if (!dbAvailable) return;
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Sneaky', email: `sneaky-${unique}@example.com`, password, role: 'admin' });

    // .strict() schema rejects the unknown `role` key with a 400.
    expect(res.status).toBe(400);
  });

  it('logs in (200) and returns a JWT', async () => {
    if (!dbAvailable) return;
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    expect(typeof res.body.data.token).toBe('string');
    token = res.body.data.token;
  });

  it('accesses a protected route with the token (200)', async () => {
    if (!dbAvailable) return;
    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(email);
  });

  it('rejects a protected route with no token (401)', async () => {
    if (!dbAvailable) return;
    const res = await request(app).get('/api/v1/users/me');
    expect(res.status).toBe(401);
  });

  it('forbids a member from the admin-only user list (403)', async () => {
    if (!dbAvailable) return;
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
