import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/test-db.js';

describe('Phase 0 Infrastructure Smoke Tests', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('has all required PostgreSQL tables migrated', async () => {
    const res = await pool.query<{ table_name: string }>(
      `
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        ORDER BY table_name;
      `,
    );
    const tables = res.rows.map((r) => r.table_name);
    expect(tables).toEqual(
      expect.arrayContaining(['bookings', 'events', 'refunds', 'schema_migrations', 'users']),
    );
  });
});
