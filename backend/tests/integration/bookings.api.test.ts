import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { createTestUser } from '../helpers/auth-helper.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/test-db.js';

function futureIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

async function insertEvent(overrides?: {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  eventDate?: string;
  ticketPrice?: number;
  seatsAvailable?: number;
  status?: 'active' | 'cancelled';
}) {
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  const res = await pool.query<{
    id: string;
    event_code: string;
    seats_available: number;
    ticket_price: string;
  }>(
    `
      INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, seats_available, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, event_code, seats_available, ticket_price;
    `,
    [
      overrides?.eventCode ?? `BK-${suffix}`,
      overrides?.name ?? 'Live Show',
      overrides?.venue ?? 'Main Arena',
      overrides?.category ?? 'concert',
      overrides?.eventDate ?? futureIso(10),
      overrides?.ticketPrice ?? 49.99,
      overrides?.seatsAvailable ?? 20,
      overrides?.status ?? 'active',
    ],
  );
  return res.rows[0];
}

describe('Bookings API (/api/events/:id/book, /api/bookings/me, /api/bookings/:id/cancel)', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  describe('Authentication Guards', () => {
    it('rejects unauthenticated booking requests with 401', async () => {
      const event = await insertEvent();

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .send({ tickets: 2 });
      const meRes = await request(app).get('/api/bookings/me');
      const cancelRes = await request(app).post(
        '/api/bookings/00000000-0000-0000-0000-000000000000/cancel',
      );

      expect(bookRes.status).toBe(401);
      expect(meRes.status).toBe(401);
      expect(cancelRes.status).toBe(401);
    });

    it('rejects admin users from booking tickets with 403 Forbidden without changing seats', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const event = await insertEvent({ seatsAvailable: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(403);
      expect(res.body.error).toEqual(expect.any(String));

      const eventRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(eventRow.rows[0].seats_available).toBe(10);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, stores totalPrice, decrements seatsAvailable, and returns 201', async () => {
      const user = await createTestUser({ role: 'user' });
      const event = await insertEvent({ ticketPrice: 19.99, seatsAvailable: 10 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: expect.any(String),
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        totalPrice: 59.97,
        status: 'confirmed',
        bookedAt: expect.any(String),
      });

      const eventRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(eventRow.rows[0].seats_available).toBe(7);
    });

    it('rejects invalid ticket counts (0, negative, float) with 400 without changing seats', async () => {
      const user = await createTestUser({ role: 'user' });
      const event = await insertEvent({ seatsAvailable: 10 });

      const zeroRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 0 });

      const negRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: -2 });

      const floatRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 1.5 });

      expect(zeroRes.status).toBe(400);
      expect(negRes.status).toBe(400);
      expect(floatRes.status).toBe(400);

      const eventRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(eventRow.rows[0].seats_available).toBe(10);
    });

    it('rejects booking more tickets than seatsAvailable with 409 without changing seats', async () => {
      const user = await createTestUser({ role: 'user' });
      const event = await insertEvent({ seatsAvailable: 3 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 4 });

      expect(res.status).toBe(409);

      const eventRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(eventRow.rows[0].seats_available).toBe(3);
    });

    it('rejects booking a past event or a cancelled event with 409 Conflict', async () => {
      const user = await createTestUser({ role: 'user' });
      const pastEvent = await insertEvent({ eventDate: pastIso(1), seatsAvailable: 10 });
      const cancelledEvent = await insertEvent({ status: 'cancelled', seatsAvailable: 10 });

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 1 });

      const cancelledRes = await request(app)
        .post(`/api/events/${cancelledEvent.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 1 });

      expect(pastRes.status).toBe(409);
      expect(cancelledRes.status).toBe(409);
    });

    it('returns 404 when event does not exist', async () => {
      const user = await createTestUser({ role: 'user' });

      const res = await request(app)
        .post('/api/events/00000000-0000-0000-0000-000000000000/book')
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
    });

    it('preserves historical totalPrice even if admin later updates event ticketPrice', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const user = await createTestUser({ role: 'user' });
      const event = await insertEvent({ ticketPrice: 50, seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 2 });
      expect(bookRes.status).toBe(201);
      expect(bookRes.body.totalPrice).toBe(100);

      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ ticketPrice: 120 });

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user.token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body).toHaveLength(1);
      expect(meRes.body[0].totalPrice).toBe(100);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings with event status and refund details after admin cancellation', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const user1 = await createTestUser({ role: 'user' });
      const user2 = await createTestUser({ role: 'user' });
      const activeEvent = await insertEvent({ name: 'Active Conf', ticketPrice: 30, seatsAvailable: 10 });
      const cancelEvent = await insertEvent({ name: 'Cancelled Show', ticketPrice: 40, seatsAvailable: 10 });

      await request(app)
        .post(`/api/events/${activeEvent.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 1 });

      await request(app)
        .post(`/api/events/${cancelEvent.id}/book`)
        .set('Authorization', `Bearer ${user1.token}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${activeEvent.id}/book`)
        .set('Authorization', `Bearer ${user2.token}`)
        .send({ tickets: 1 });

      // Admin cancels cancelEvent -> triggers booking cancellation + refund
      const cancelEventRes = await request(app)
        .post(`/api/events/${cancelEvent.id}/cancel`)
        .set('Authorization', `Bearer ${admin.token}`);
      expect(cancelEventRes.status).toBe(200);

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1.token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body).toHaveLength(2);

      const activeBooking = meRes.body.find((b: { eventId: string }) => b.eventId === activeEvent.id);
      const cancelledBooking = meRes.body.find((b: { eventId: string }) => b.eventId === cancelEvent.id);

      expect(activeBooking).toMatchObject({
        status: 'confirmed',
        event: {
          id: activeEvent.id,
          name: 'Active Conf',
          status: 'active',
        },
        refund: null,
      });

      expect(cancelledBooking).toMatchObject({
        status: 'cancelled',
        totalPrice: 80,
        event: {
          id: cancelEvent.id,
          name: 'Cancelled Show',
          status: 'cancelled',
        },
        refund: {
          amount: 80,
          status: 'processed',
          reason: 'event_cancelled',
        },
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels the user own confirmed booking before event start and restores seatsAvailable', async () => {
      const user = await createTestUser({ role: 'user' });
      const event = await insertEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 4 });
      expect(bookRes.status).toBe(201);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${user.token}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.status).toBe('cancelled');

      const eventRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(eventRow.rows[0].seats_available).toBe(10);
    });

    it('rejects cancelling another user booking with 403 Forbidden', async () => {
      const owner = await createTestUser({ role: 'user' });
      const other = await createTestUser({ role: 'user' });
      const event = await insertEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${owner.token}`)
        .send({ tickets: 2 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${other.token}`);

      expect(cancelRes.status).toBe(403);

      const eventRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(eventRow.rows[0].seats_available).toBe(8);
    });

    it('rejects cancelling the same booking twice with 409 Conflict without double-returning seats', async () => {
      const user = await createTestUser({ role: 'user' });
      const event = await insertEvent({ seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ tickets: 3 });

      const firstCancel = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${user.token}`);
      expect(firstCancel.status).toBe(200);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookRes.body.id}/cancel`)
        .set('Authorization', `Bearer ${user.token}`);
      expect(secondCancel.status).toBe(409);

      const eventRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(eventRow.rows[0].seats_available).toBe(10);
    });

    it('rejects cancelling a booking after the event has already started with 409 Conflict', async () => {
      const user = await createTestUser({ role: 'user' });
      const pastEvent = await insertEvent({ eventDate: pastIso(1), seatsAvailable: 5 });

      const inserted = await pool.query<{ id: string }>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
         VALUES ($1, $2, 2, 100.00, 'confirmed') RETURNING id`,
        [user.id, pastEvent.id],
      );

      const res = await request(app)
        .post(`/api/bookings/${inserted.rows[0].id}/cancel`)
        .set('Authorization', `Bearer ${user.token}`);

      expect(res.status).toBe(409);
    });

    it('returns 404 for non-existent booking ID', async () => {
      const user = await createTestUser({ role: 'user' });

      const res = await request(app)
        .post('/api/bookings/00000000-0000-0000-0000-000000000000/cancel')
        .set('Authorization', `Bearer ${user.token}`);

      expect(res.status).toBe(404);
    });
  });
});
