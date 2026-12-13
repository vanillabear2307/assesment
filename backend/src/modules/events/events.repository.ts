import type { PoolClient } from 'pg';
import { pool } from '../../config/db.js';
import {
  normalizeEndDate,
  type CreateEventInput,
  type SearchEventsQuery,
  type UpdateEventInput,
} from './events.schema.js';

export type EventStatus = 'active' | 'cancelled';

export interface EventRecord {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_date: Date;
  ticket_price: string;
  seats_available: number;
  status: EventStatus;
  created_at: Date;
  updated_at: Date;
}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  seatsAvailable: number;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
}

export function toEventDto(row: EventRecord): EventDto {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    eventDate: row.event_date.toISOString(),
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: row.seats_available,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function createEventRow(input: CreateEventInput): Promise<EventRecord> {
  const result = await pool.query<EventRecord>(
    `
      INSERT INTO events (event_code, name, venue, category, event_date, ticket_price, seats_available)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `,
    [
      input.eventCode,
      input.name,
      input.venue,
      input.category,
      input.eventDate,
      input.ticketPrice,
      input.seatsAvailable,
    ],
  );
  return result.rows[0];
}

export async function findUpcomingActiveEvents(): Promise<EventRecord[]> {
  const result = await pool.query<EventRecord>(
    `
      SELECT *
      FROM events
      WHERE status = 'active' AND event_date > NOW()
      ORDER BY event_date ASC;
    `,
  );
  return result.rows;
}

export async function searchUpcomingActiveEvents(filters: SearchEventsQuery): Promise<EventRecord[]> {
  const conditions: string[] = [`status = 'active'`, `event_date > NOW()`];
  const values: unknown[] = [];

  if (filters.name) {
    values.push(`%${filters.name}%`);
    conditions.push(`name ILIKE $${values.length}`);
  }
  if (filters.venue) {
    values.push(`%${filters.venue}%`);
    conditions.push(`venue ILIKE $${values.length}`);
  }
  if (filters.city) {
    values.push(`%${filters.city}%`);
    conditions.push(`venue ILIKE $${values.length}`);
  }
  if (filters.category) {
    values.push(`%${filters.category}%`);
    conditions.push(`category ILIKE $${values.length}`);
  }
  if (filters.startDate) {
    values.push(filters.startDate);
    conditions.push(`event_date >= $${values.length}`);
  }
  if (filters.endDate) {
    values.push(normalizeEndDate(filters.endDate));
    conditions.push(`event_date <= $${values.length}`);
  }
  if (filters.minPrice !== undefined) {
    values.push(filters.minPrice);
    conditions.push(`ticket_price >= $${values.length}`);
  }
  if (filters.maxPrice !== undefined) {
    values.push(filters.maxPrice);
    conditions.push(`ticket_price <= $${values.length}`);
  }

  const sql = `
    SELECT *
    FROM events
    WHERE ${conditions.join(' AND ')}
    ORDER BY event_date ASC;
  `;

  const result = await pool.query<EventRecord>(sql, values);
  return result.rows;
}

export async function findEventById(id: string): Promise<EventRecord | null> {
  const result = await pool.query<EventRecord>('SELECT * FROM events WHERE id = $1 LIMIT 1;', [id]);
  return result.rows[0] ?? null;
}

export async function findEventByIdForUpdate(
  client: PoolClient,
  id: string,
): Promise<EventRecord | null> {
  const result = await client.query<EventRecord>(
    'SELECT * FROM events WHERE id = $1 FOR UPDATE;',
    [id],
  );
  return result.rows[0] ?? null;
}

export async function updateEventRow(id: string, input: UpdateEventInput): Promise<EventRecord | null> {
  const updates: string[] = [];
  const values: unknown[] = [];

  if (input.eventCode !== undefined) {
    values.push(input.eventCode);
    updates.push(`event_code = $${values.length}`);
  }
  if (input.name !== undefined) {
    values.push(input.name);
    updates.push(`name = $${values.length}`);
  }
  if (input.venue !== undefined) {
    values.push(input.venue);
    updates.push(`venue = $${values.length}`);
  }
  if (input.category !== undefined) {
    values.push(input.category);
    updates.push(`category = $${values.length}`);
  }
  if (input.eventDate !== undefined) {
    values.push(input.eventDate);
    updates.push(`event_date = $${values.length}`);
  }
  if (input.ticketPrice !== undefined) {
    values.push(input.ticketPrice);
    updates.push(`ticket_price = $${values.length}`);
  }

  updates.push('updated_at = NOW()');
  values.push(id);

  const result = await pool.query<EventRecord>(
    `
      UPDATE events
      SET ${updates.join(', ')}
      WHERE id = $${values.length}
      RETURNING *;
    `,
    values,
  );
  return result.rows[0] ?? null;
}

export async function incrementEventSeats(
  client: PoolClient,
  id: string,
  seats: number,
): Promise<EventRecord> {
  const result = await client.query<EventRecord>(
    `
      UPDATE events
      SET seats_available = seats_available + $1, updated_at = NOW()
      WHERE id = $2
      RETURNING *;
    `,
    [seats, id],
  );
  return result.rows[0];
}

export async function markEventCancelled(client: PoolClient, id: string): Promise<EventRecord> {
  const result = await client.query<EventRecord>(
    `
      UPDATE events
      SET status = 'cancelled', updated_at = NOW()
      WHERE id = $1
      RETURNING *;
    `,
    [id],
  );
  return result.rows[0];
}

export interface CancelledBookingRow {
  id: string;
  user_id: string;
  total_price: string;
}

export async function cancelConfirmedBookingsForEvent(
  client: PoolClient,
  eventId: string,
): Promise<CancelledBookingRow[]> {
  const result = await client.query<CancelledBookingRow>(
    `
      UPDATE bookings
      SET status = 'cancelled'
      WHERE event_id = $1 AND status = 'confirmed'
      RETURNING id, user_id, total_price;
    `,
    [eventId],
  );
  return result.rows;
}

export async function insertRefundRecord(
  client: PoolClient,
  params: { bookingId: string; userId: string; amount: string; reason: string },
): Promise<void> {
  await client.query(
    `
      INSERT INTO refunds (booking_id, user_id, amount, status, reason)
      VALUES ($1, $2, $3, 'processed', $4);
    `,
    [params.bookingId, params.userId, params.amount, params.reason],
  );
}

export async function countEventBookings(id: string): Promise<number> {
  const result = await pool.query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM bookings WHERE event_id = $1;',
    [id],
  );
  return Number(result.rows[0].count);
}

export async function deleteEventRow(id: string): Promise<boolean> {
  const result = await pool.query('DELETE FROM events WHERE id = $1 RETURNING id;', [id]);
  return (result.rowCount ?? 0) > 0;
}
