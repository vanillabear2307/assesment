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

async function insertEventRow(overrides?: {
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
    name: string;
    venue: string;
    category: string;
    event_date: Date;
    ticket_price: string;
    seats_available: number;
    status: 'active' | 'cancelled';
  }>(
    `
      INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, seats_available, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *;
    `,
    [
      overrides?.eventCode ?? `EVT-${suffix}`,
      overrides?.name ?? 'Summer Concert',
      overrides?.venue ?? 'City Arena',
      overrides?.category ?? 'concert',
      overrides?.eventDate ?? futureIso(10),
      overrides?.ticketPrice ?? 50.0,
      overrides?.seatsAvailable ?? 100,
      overrides?.status ?? 'active',
    ],
  );
  return res.rows[0];
}

describe('Events API (/api/events)', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  describe('Authentication & Authorization Guards', () => {
    it('rejects unauthenticated requests to GET /api/events, /search, and /:id with 401', async () => {
      const event = await insertEventRow();

      const listRes = await request(app).get('/api/events');
      const searchRes = await request(app).get('/api/events/search?name=Summer');
      const getRes = await request(app).get(`/api/events/${event.id}`);

      expect(listRes.status).toBe(401);
      expect(searchRes.status).toBe(401);
      expect(getRes.status).toBe(401);
    });

    it('rejects non-admin users on admin event routes with 403', async () => {
      const user = await createTestUser({ role: 'user' });
      const event = await insertEventRow();

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${user.token}`)
        .send({
          eventCode: 'CONF-2026',
          name: 'Tech Conf',
          venue: 'Expo Hall',
          category: 'conference',
          eventDate: futureIso(5),
          ticketPrice: 99.99,
          seatsAvailable: 200,
        });

      const updateRes = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ name: 'Updated Name' });

      const deleteRes = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${user.token}`);

      const addSeatsRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ seats: 10 });

      const cancelRes = await request(app)
        .post(`/api/events/${event.id}/cancel`)
        .set('Authorization', `Bearer ${user.token}`);

      expect(createRes.status).toBe(403);
      expect(updateRes.status).toBe(403);
      expect(deleteRes.status).toBe(403);
      expect(addSeatsRes.status).toBe(403);
      expect(cancelRes.status).toBe(403);
    });
  });

  describe('POST /api/events (Admin)', () => {
    it('creates a new active event and returns 201', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const eventDate = futureIso(15);

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          eventCode: 'ROCK-001',
          name: 'Rock Festival',
          venue: 'Grand Stadium',
          category: 'concert',
          eventDate,
          ticketPrice: 75.5,
          seatsAvailable: 500,
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: expect.any(String),
        eventCode: 'ROCK-001',
        name: 'Rock Festival',
        venue: 'Grand Stadium',
        category: 'concert',
        ticketPrice: 75.5,
        seatsAvailable: 500,
        status: 'active',
      });
    });

    it('rejects duplicate eventCode with 409 Conflict', async () => {
      const admin = await createTestUser({ role: 'admin' });
      await insertEventRow({ eventCode: 'DUP-100' });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          eventCode: 'DUP-100',
          name: 'Another Show',
          venue: 'Main Hall',
          category: 'theatre',
          eventDate: futureIso(10),
          ticketPrice: 40,
          seatsAvailable: 80,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toEqual(expect.any(String));
    });

    it('rejects negative ticketPrice, negative seats, or past eventDate with 400', async () => {
      const admin = await createTestUser({ role: 'admin' });

      const pastRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          eventCode: 'PAST-001',
          name: 'Old Event',
          venue: 'Arena',
          category: 'sports',
          eventDate: pastIso(2),
          ticketPrice: 20,
          seatsAvailable: 50,
        });

      const badNumbersRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          eventCode: 'BAD-001',
          name: 'Bad Numbers',
          venue: 'Arena',
          category: 'sports',
          eventDate: futureIso(5),
          ticketPrice: -10,
          seatsAvailable: -1,
        });

      expect(pastRes.status).toBe(400);
      expect(badNumbersRes.status).toBe(400);
    });
  });

  describe('GET /api/events, GET /api/events/:id, GET /api/events/search', () => {
    it('lists only active upcoming events sorted by eventDate ascending', async () => {
      const user = await createTestUser({ role: 'user' });
      const later = await insertEventRow({ eventCode: 'E-LATER', eventDate: futureIso(20) });
      const sooner = await insertEventRow({ eventCode: 'E-SOONER', eventDate: futureIso(3) });
      await insertEventRow({ eventCode: 'E-PAST', eventDate: pastIso(1) });
      await insertEventRow({
        eventCode: 'E-CANCELLED',
        eventDate: futureIso(5),
        status: 'cancelled',
      });

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${user.token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
      expect(res.body[0].id).toBe(sooner.id);
      expect(res.body[1].id).toBe(later.id);
    });

    it('retrieves a single event by id and returns 404 for unknown id', async () => {
      const user = await createTestUser({ role: 'user' });
      const event = await insertEventRow({ eventCode: 'SINGLE-1', name: 'Jazz Night' });

      const foundRes = await request(app)
        .get(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${user.token}`);

      expect(foundRes.status).toBe(200);
      expect(foundRes.body).toMatchObject({
        id: event.id,
        eventCode: 'SINGLE-1',
        name: 'Jazz Night',
        status: 'active',
      });

      const missingRes = await request(app)
        .get('/api/events/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${user.token}`);

      expect(missingRes.status).toBe(404);
    });

    it('searches active upcoming events by name, venue, category, date range, and price range (AND)', async () => {
      const user = await createTestUser({ role: 'user' });

      const match = await insertEventRow({
        eventCode: 'MATCH-1',
        name: 'Indie Rock Live',
        venue: 'Downtown Arena',
        category: 'concert',
        eventDate: futureIso(10),
        ticketPrice: 60,
      });
      await insertEventRow({
        eventCode: 'PRICE-HIGH',
        name: 'Indie Rock VIP',
        venue: 'Downtown Arena',
        category: 'concert',
        eventDate: futureIso(10),
        ticketPrice: 200,
      });
      await insertEventRow({
        eventCode: 'CANCELLED-MATCH',
        name: 'Indie Rock Live Cancelled',
        venue: 'Downtown Arena',
        category: 'concert',
        eventDate: futureIso(10),
        ticketPrice: 60,
        status: 'cancelled',
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({
          name: 'indie rock',
          venue: 'downtown',
          category: 'CONCERT',
          startDate: futureIso(5),
          endDate: futureIso(15),
          minPrice: '40',
          maxPrice: '100',
        })
        .set('Authorization', `Bearer ${user.token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe(match.id);
    });

    it('includes events happening later on the same day when endDate is a date-only string', async () => {
      const user = await createTestUser({ role: 'user' });
      const targetDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      const eveningEvent = await insertEventRow({
        eventCode: 'SAME-DAY-EVENING',
        name: 'Evening Gala',
        venue: 'City Hall, Mumbai',
        category: 'concert',
        eventDate: `${targetDate}T18:30:00.000Z`,
        ticketPrice: 100,
      });

      const res = await request(app)
        .get('/api/events/search')
        .query({ endDate: targetDate })
        .set('Authorization', `Bearer ${user.token}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe(eveningEvent.id);
    });

    it('rejects search when minPrice > maxPrice or startDate > endDate with 400 Bad Request', async () => {
      const user = await createTestUser({ role: 'user' });

      const badPriceRes = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '500', maxPrice: '100' })
        .set('Authorization', `Bearer ${user.token}`);

      expect(badPriceRes.status).toBe(400);

      const badDateRes = await request(app)
        .get('/api/events/search')
        .query({ startDate: '2027-06-20', endDate: '2027-06-10' })
        .set('Authorization', `Bearer ${user.token}`);

      expect(badDateRes.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id (Admin)', () => {
    it('updates event details and keeps seatsAvailable read-only', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const event = await insertEventRow({
        eventCode: 'UPD-1',
        name: 'Original Name',
        ticketPrice: 40,
        seatsAvailable: 100,
      });

      const updateRes = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({
          name: 'Updated Name',
          ticketPrice: 55.25,
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body).toMatchObject({
        id: event.id,
        name: 'Updated Name',
        ticketPrice: 55.25,
        seatsAvailable: 100,
      });

      const seatEditRes = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seatsAvailable: 999 });

      expect(seatEditRes.status).toBe(400);

      const dbRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(dbRow.rows[0].seats_available).toBe(100);
    });

    it('rejects updating eventCode to a duplicate code with 409 Conflict', async () => {
      const admin = await createTestUser({ role: 'admin' });
      await insertEventRow({ eventCode: 'CODE-A' });
      const eventB = await insertEventRow({ eventCode: 'CODE-B' });

      const res = await request(app)
        .put(`/api/events/${eventB.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ eventCode: 'CODE-A' });

      expect(res.status).toBe(409);
    });

    it('rejects moving eventDate to the past (400) and rejects updating a cancelled event (409)', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const activeEvent = await insertEventRow({ eventCode: 'ACT-1' });
      const cancelledEvent = await insertEventRow({ eventCode: 'CAN-1', status: 'cancelled' });

      const pastDateRes = await request(app)
        .put(`/api/events/${activeEvent.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ eventDate: pastIso(2) });

      const cancelledRes = await request(app)
        .put(`/api/events/${cancelledEvent.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ name: 'Should Not Update' });

      expect(pastDateRes.status).toBe(400);
      expect(cancelledRes.status).toBe(409);
    });
  });

  describe('POST /api/events/:id/add-seats (Admin)', () => {
    it('increments seatsAvailable for an active upcoming event', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const event = await insertEventRow({ seatsAvailable: 25 });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.seatsAvailable).toBe(75);
    });

    it('rejects invalid seat counts (< 1 or non-integer) with 400 without changing seats', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const event = await insertEventRow({ seatsAvailable: 25 });

      const zeroRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 0 });

      const floatRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 2.5 });

      expect(zeroRes.status).toBe(400);
      expect(floatRes.status).toBe(400);

      const dbRow = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(dbRow.rows[0].seats_available).toBe(25);
    });

    it('rejects adding seats to a past or cancelled event with 409 Conflict', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const pastEvent = await insertEventRow({ eventDate: pastIso(1) });
      const cancelledEvent = await insertEventRow({ status: 'cancelled' });

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent.id}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 10 });

      const cancelledRes = await request(app)
        .post(`/api/events/${cancelledEvent.id}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 10 });

      expect(pastRes.status).toBe(409);
      expect(cancelledRes.status).toBe(409);
    });
  });

  describe('POST /api/events/:id/cancel (Admin)', () => {
    it('cancels an active event, cancels all confirmed bookings, and triggers refunds', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const user1 = await createTestUser({ role: 'user' });
      const user2 = await createTestUser({ role: 'user' });
      const event = await insertEventRow({ ticketPrice: 50, seatsAvailable: 95 });

      const b1 = await pool.query<{ id: string }>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
         VALUES ($1, $2, 2, 100.00, 'confirmed') RETURNING id`,
        [user1.id, event.id],
      );
      const b2 = await pool.query<{ id: string }>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
         VALUES ($1, $2, 3, 150.00, 'confirmed') RETURNING id`,
        [user2.id, event.id],
      );
      // Already cancelled booking should NOT receive a refund
      const b3 = await pool.query<{ id: string }>(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
         VALUES ($1, $2, 1, 50.00, 'cancelled') RETURNING id`,
        [user1.id, event.id],
      );

      const res = await request(app)
        .post(`/api/events/${event.id}/cancel`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);
      expect(res.body.event.status).toBe('cancelled');
      expect(res.body.cancelledBookingsCount).toBe(2);
      expect(res.body.totalRefundedAmount).toBe(250);

      const bookingRows = await pool.query<{ id: string; status: string }>(
        'SELECT id, status FROM bookings WHERE event_id = $1',
        [event.id],
      );
      expect(bookingRows.rows.every((r) => r.status === 'cancelled')).toBe(true);

      const refundRows = await pool.query<{
        booking_id: string;
        user_id: string;
        amount: string;
        status: string;
        reason: string;
      }>('SELECT booking_id, user_id, amount, status, reason FROM refunds ORDER BY amount ASC');

      expect(refundRows.rows).toHaveLength(2);
      expect(refundRows.rows[0]).toMatchObject({
        booking_id: b1.rows[0].id,
        user_id: user1.id,
        amount: '100.00',
        status: 'processed',
        reason: 'event_cancelled',
      });
      expect(refundRows.rows[1]).toMatchObject({
        booking_id: b2.rows[0].id,
        user_id: user2.id,
        amount: '150.00',
        status: 'processed',
        reason: 'event_cancelled',
      });
      expect(refundRows.rows.find((r) => r.booking_id === b3.rows[0].id)).toBeUndefined();
    });

    it('rejects cancelling an already-cancelled or past event with 409 Conflict', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const cancelledEvent = await insertEventRow({ status: 'cancelled' });
      const pastEvent = await insertEventRow({ eventDate: pastIso(1) });

      const res1 = await request(app)
        .post(`/api/events/${cancelledEvent.id}/cancel`)
        .set('Authorization', `Bearer ${admin.token}`);

      const res2 = await request(app)
        .post(`/api/events/${pastEvent.id}/cancel`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res1.status).toBe(409);
      expect(res2.status).toBe(409);
    });
  });

  describe('DELETE /api/events/:id (Admin)', () => {
    it('deletes an event when it has no bookings', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const event = await insertEventRow();

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(200);

      const dbRow = await pool.query('SELECT id FROM events WHERE id = $1', [event.id]);
      expect(dbRow.rowCount).toBe(0);
    });

    it('rejects deleting an event that has confirmed bookings with 409 Conflict', async () => {
      const admin = await createTestUser({ role: 'admin' });
      const user = await createTestUser({ role: 'user' });
      const event = await insertEventRow();

      await pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
         VALUES ($1, $2, 2, 100.00, 'confirmed')`,
        [user.id, event.id],
      );

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${admin.token}`);

      expect(res.status).toBe(409);

      const dbRow = await pool.query('SELECT id FROM events WHERE id = $1', [event.id]);
      expect(dbRow.rowCount).toBe(1);
    });
  });
});
