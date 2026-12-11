import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { createTestUser } from '../helpers/auth-helper.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/test-db.js';

describe('Bookings Concurrency (PostgreSQL SELECT ... FOR UPDATE)', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  it('prevents overselling when multiple users book the last seats concurrently', async () => {
    const users = await Promise.all([
      createTestUser({ role: 'user' }),
      createTestUser({ role: 'user' }),
      createTestUser({ role: 'user' }),
      createTestUser({ role: 'user' }),
      createTestUser({ role: 'user' }),
    ]);

    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const eventResult = await pool.query<{ id: string }>(
      `
        INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, seats_available, status)
        VALUES ('HOT-SHOW', 'Hot Concert', 'Arena', 'concert', $1, 100.00, 4, 'active')
        RETURNING id;
      `,
      [futureDate],
    );
    const eventId = eventResult.rows[0].id;

    // 5 concurrent requests x 2 tickets each = 10 requested, only 4 seats available
    const responses = await Promise.all(
      users.map((u) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${u.token}`)
          .send({ tickets: 2 }),
      ),
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(2);
    expect(conflicts).toHaveLength(3);

    const eventRow = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [eventId],
    );
    expect(eventRow.rows[0].seats_available).toBe(0);

    const bookingsCount = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM bookings WHERE event_id = $1 AND status = 'confirmed'`,
      [eventId],
    );
    expect(Number(bookingsCount.rows[0].count)).toBe(2);
  });
});
