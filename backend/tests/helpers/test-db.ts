import { closePool, pool } from '../../src/config/db.js';
import { env, getTestDatabaseUrl } from '../../src/config/env.js';
import { runMigrations } from '../../src/db/migrate.js';

let migrated = false;

function assertTestEnvironment(): string {
  if (env.NODE_ENV !== 'test') {
    throw new Error(`Refusing to run test DB helpers outside NODE_ENV=test (got "${env.NODE_ENV}").`);
  }
  return getTestDatabaseUrl();
}

export async function setupTestDb(): Promise<void> {
  const testDbUrl = assertTestEnvironment();
  if (!migrated) {
    await runMigrations(testDbUrl);
    migrated = true;
  }
}

export async function resetTestDb(): Promise<void> {
  assertTestEnvironment();
  await pool.query('TRUNCATE TABLE refunds, bookings, events, users RESTART IDENTITY CASCADE');
}

export async function teardownTestDb(): Promise<void> {
  await closePool();
}
