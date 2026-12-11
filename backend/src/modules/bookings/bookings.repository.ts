import type { PoolClient } from 'pg';
import { pool } from '../../config/db.js';
import type { EventStatus } from '../events/events.repository.js';

export type BookingStatus = 'confirmed' | 'cancelled';
export type RefundStatus = 'pending' | 'processed';

export interface BookingRecord {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: string;
  booked_at: Date;
  status: BookingStatus;
}

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
}

export interface UserBookingWithDetailsDto extends BookingDto {
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
    status: EventStatus;
  };
  refund: {
    id: string;
    amount: number;
    status: RefundStatus;
    reason: string;
    createdAt: string;
  } | null;
}

export function toBookingDto(row: BookingRecord): BookingDto {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: Number(row.total_price),
    bookedAt: row.booked_at.toISOString(),
    status: row.status,
  };
}

export async function decrementEventSeats(
  client: PoolClient,
  eventId: string,
  tickets: number,
): Promise<void> {
  await client.query(
    `
      UPDATE events
      SET seats_available = seats_available - $1, updated_at = NOW()
      WHERE id = $2;
    `,
    [tickets, eventId],
  );
}

export async function createBookingRow(
  client: PoolClient,
  params: {
    userId: string;
    eventId: string;
    tickets: number;
    totalPrice: number;
  },
): Promise<BookingRecord> {
  const result = await client.query<BookingRecord>(
    `
      INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
      VALUES ($1, $2, $3, $4, 'confirmed')
      RETURNING *;
    `,
    [params.userId, params.eventId, params.tickets, params.totalPrice.toFixed(2)],
  );
  return result.rows[0];
}

export async function findBookingByIdForUpdate(
  client: PoolClient,
  bookingId: string,
): Promise<BookingRecord | null> {
  const result = await client.query<BookingRecord>(
    'SELECT * FROM bookings WHERE id = $1 FOR UPDATE;',
    [bookingId],
  );
  return result.rows[0] ?? null;
}

export async function markBookingCancelled(
  client: PoolClient,
  bookingId: string,
): Promise<BookingRecord> {
  const result = await client.query<BookingRecord>(
    `
      UPDATE bookings
      SET status = 'cancelled'
      WHERE id = $1
      RETURNING *;
    `,
    [bookingId],
  );
  return result.rows[0];
}

interface UserBookingJoinRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  total_price: string;
  booked_at: Date;
  status: BookingStatus;
  e_id: string;
  e_event_code: string;
  e_name: string;
  e_venue: string;
  e_category: string;
  e_event_date: Date;
  e_ticket_price: string;
  e_status: EventStatus;
  r_id: string | null;
  r_amount: string | null;
  r_status: RefundStatus | null;
  r_reason: string | null;
  r_created_at: Date | null;
}

export async function findBookingsByUserId(userId: string): Promise<UserBookingWithDetailsDto[]> {
  const result = await pool.query<UserBookingJoinRow>(
    `
      SELECT
        b.id,
        b.user_id,
        b.event_id,
        b.tickets,
        b.total_price,
        b.booked_at,
        b.status,
        e.id AS e_id,
        e.event_code AS e_event_code,
        e.name AS e_name,
        e.venue AS e_venue,
        e.category AS e_category,
        e.event_date AS e_event_date,
        e.ticket_price AS e_ticket_price,
        e.status AS e_status,
        r.id AS r_id,
        r.amount AS r_amount,
        r.status AS r_status,
        r.reason AS r_reason,
        r.created_at AS r_created_at
      FROM bookings b
      INNER JOIN events e ON e.id = b.event_id
      LEFT JOIN refunds r ON r.booking_id = b.id
      WHERE b.user_id = $1
      ORDER BY b.booked_at DESC;
    `,
    [userId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: Number(row.total_price),
    bookedAt: row.booked_at.toISOString(),
    status: row.status,
    event: {
      id: row.e_id,
      eventCode: row.e_event_code,
      name: row.e_name,
      venue: row.e_venue,
      category: row.e_category,
      eventDate: row.e_event_date.toISOString(),
      ticketPrice: Number(row.e_ticket_price),
      status: row.e_status,
    },
    refund:
      row.r_id && row.r_amount !== null && row.r_status && row.r_reason && row.r_created_at
        ? {
            id: row.r_id,
            amount: Number(row.r_amount),
            status: row.r_status,
            reason: row.r_reason,
            createdAt: row.r_created_at.toISOString(),
          }
        : null,
  }));
}
