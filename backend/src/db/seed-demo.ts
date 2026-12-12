import bcrypt from 'bcrypt';
import type { PoolClient } from 'pg';
import { closePool, withTransaction } from '../config/db.js';
import { env } from '../config/env.js';

const DEMO_USER_PASSWORD = 'UserPassword123!';

// Deterministic UUIDs for bookings & refunds so repeated runs are idempotent
// and manual API testing (curl/Postman) can rely on stable IDs.
const BOOKING_IDS = {
  aliceConfirmedConcert: '11111111-1111-4111-8111-111111111101',
  aliceConfirmedCancelTarget: '11111111-1111-4111-8111-111111111102',
  aliceCancelledOnCancelTarget: '11111111-1111-4111-8111-111111111103',
  aliceCancelledOnlyEvent: '11111111-1111-4111-8111-111111111104',
  alicePastEvent: '11111111-1111-4111-8111-111111111105',
  aliceRefundedProcessed: '11111111-1111-4111-8111-111111111106',
  bobConfirmedConcert: '22222222-2222-4222-8222-222222222201',
  bobConfirmedCancelTarget: '22222222-2222-4222-8222-222222222202',
  bobConfirmedFreeEvent: '22222222-2222-4222-8222-222222222203',
  bobRefundedPending: '22222222-2222-4222-8222-222222222204',
} as const;

const REFUND_IDS = {
  aliceProcessed: '33333333-3333-4333-8333-333333333301',
  bobPending: '33333333-3333-4333-8333-333333333302',
} as const;

function daysFromNow(days: number, hourUtc = 14): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date.toISOString();
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

interface SeedUserDef {
  key: 'admin' | 'alice' | 'bob' | 'charlie';
  name: string;
  email: string;
  password: string;
  role: 'admin' | 'user';
  purpose: string;
}

interface SeedEventDef {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: string;
  seatsAvailable: number;
  status: 'active' | 'cancelled';
  purpose: string;
}

interface SeedBookingDef {
  id: string;
  userKey: SeedUserDef['key'];
  eventCode: string;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  purpose: string;
}

interface SeedRefundDef {
  id: string;
  bookingId: string;
  userKey: SeedUserDef['key'];
  amount: string;
  status: 'pending' | 'processed';
  reason: string;
  createdAt: string;
}

async function ensureUser(client: PoolClient, user: SeedUserDef): Promise<string> {
  const passwordHash = await bcrypt.hash(user.password, 10);
  const inserted = await client.query<{ id: string }>(
    `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (email) DO NOTHING
      RETURNING id;
    `,
    [user.name, user.email.toLowerCase(), passwordHash, user.role],
  );

  if (inserted.rows[0]) {
    return inserted.rows[0].id;
  }

  const existing = await client.query<{ id: string }>(
    'SELECT id FROM users WHERE email = $1',
    [user.email.toLowerCase()],
  );
  return existing.rows[0].id;
}

async function ensureEvent(client: PoolClient, event: SeedEventDef): Promise<string> {
  const inserted = await client.query<{ id: string }>(
    `
      INSERT INTO events (
        event_code,
        name,
        venue,
        category,
        event_date,
        ticket_price,
        seats_available,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (event_code) DO NOTHING
      RETURNING id;
    `,
    [
      event.eventCode,
      event.name,
      event.venue,
      event.category,
      event.eventDate,
      event.ticketPrice,
      event.seatsAvailable,
      event.status,
    ],
  );

  if (inserted.rows[0]) {
    return inserted.rows[0].id;
  }

  const existing = await client.query<{ id: string }>(
    'SELECT id FROM events WHERE event_code = $1',
    [event.eventCode],
  );
  return existing.rows[0].id;
}

async function ensureBooking(
  client: PoolClient,
  booking: SeedBookingDef,
  userId: string,
  eventId: string,
): Promise<void> {
  await client.query(
    `
      INSERT INTO bookings (id, user_id, event_id, tickets, total_price, booked_at, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (id) DO NOTHING;
    `,
    [
      booking.id,
      userId,
      eventId,
      booking.tickets,
      booking.totalPrice,
      booking.bookedAt,
      booking.status,
    ],
  );
}

async function ensureRefund(
  client: PoolClient,
  refund: SeedRefundDef,
  userId: string,
): Promise<void> {
  await client.query(
    `
      INSERT INTO refunds (id, booking_id, user_id, amount, status, reason, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (booking_id) DO NOTHING;
    `,
    [
      refund.id,
      refund.bookingId,
      userId,
      refund.amount,
      refund.status,
      refund.reason,
      refund.createdAt,
    ],
  );
}

async function seedDemo(): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to run demo seed in production environment.');
  }
  if (env.NODE_ENV === 'test') {
    throw new Error('Refusing to run demo seed in test environment (use test helpers instead).');
  }

  const shouldReset = process.argv.includes('--reset');

  const users: SeedUserDef[] = [
    {
      key: 'admin',
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL.toLowerCase(),
      password: env.ADMIN_PASSWORD,
      role: 'admin',
      purpose: 'Admin endpoints (create/update/add-seats/cancel/delete events) & Admin UI',
    },
    {
      key: 'alice',
      name: 'Alice Sharma',
      email: 'alice@example.com',
      password: DEMO_USER_PASSWORD,
      role: 'user',
      purpose: 'Primary user with confirmed, user-cancelled, past, historical-price & refunded bookings',
    },
    {
      key: 'bob',
      name: 'Bob Verma',
      email: 'bob@example.com',
      password: DEMO_USER_PASSWORD,
      role: 'user',
      purpose: 'Second user for cross-user 403 cancel checks, free booking, pending refund & multi-user event cancel',
    },
    {
      key: 'charlie',
      name: 'Charlie Nair',
      email: 'charlie@example.com',
      password: DEMO_USER_PASSWORD,
      role: 'user',
      purpose: 'User with 0 bookings to test empty state on GET /api/bookings/me & My Bookings UI',
    },
  ];

  const events: SeedEventDef[] = [
    {
      eventCode: 'EVT-CONCERT-01',
      name: 'Midnight Indie Rock Live',
      venue: 'Jawaharlal Nehru Stadium, Delhi',
      category: 'concert',
      eventDate: daysFromNow(7, 14),
      ticketPrice: '750.00',
      seatsAvailable: 120,
      status: 'active',
      purpose: 'Upcoming active event with bookings & updated price (Alice booked earlier at ₹500.00; DELETE -> 409)',
    },
    {
      eventCode: 'EVT-LOWSEAT-01',
      name: 'Acoustic Unplugged Night',
      venue: 'NCPA Theatre, Mumbai',
      category: 'concert',
      eventDate: daysFromNow(10, 13),
      ticketPrice: '499.99',
      seatsAvailable: 4,
      status: 'active',
      purpose: 'Low-seat (4) & decimal price (₹499.99): test insufficient seats (409), cent-safe math & concurrency',
    },
    {
      eventCode: 'EVT-SOLDOUT-01',
      name: 'Championship Finals: Mumbai vs Delhi',
      venue: 'DY Patil Stadium, Navi Mumbai',
      category: 'sports',
      eventDate: daysFromNow(14, 15),
      ticketPrice: '2499.75',
      seatsAvailable: 0,
      status: 'active',
      purpose: 'Sold-out active event (0 seats): UI shows Sold Out, book -> 409, add-seats -> restocks',
    },
    {
      eventCode: 'EVT-FREE-01',
      name: 'Open Source Developers Meetup',
      venue: 'India Habitat Centre, Delhi',
      category: 'conference',
      eventDate: daysFromNow(5, 10),
      ticketPrice: '0.00',
      seatsAvailable: 50,
      status: 'active',
      purpose: 'Free event (₹0.00): tests ticketPrice = 0 boundary & minPrice=0&maxPrice=0 search',
    },
    {
      eventCode: 'EVT-DELETABLE-01',
      name: 'Classical Sitars & Tabla Evening',
      venue: 'Music Academy, Chennai',
      category: 'theatre',
      eventDate: daysFromNow(21, 13),
      ticketPrice: '199.50',
      seatsAvailable: 40,
      status: 'active',
      purpose: 'Zero bookings: safe target for DELETE /api/events/:id -> 200',
    },
    {
      eventCode: 'EVT-CANCEL-ME',
      name: 'Global Cloud & AI Summit 2026',
      venue: 'BIEC Convention Center, Bengaluru',
      category: 'conference',
      eventDate: daysFromNow(30, 9),
      ticketPrice: '1500.00',
      seatsAvailable: 30,
      status: 'active',
      purpose: 'Has 2 confirmed bookings (Alice + Bob) & 1 already-cancelled booking: target for POST /api/events/:id/cancel',
    },
    {
      eventCode: 'EVT-CANCEL-ONLY-01',
      name: 'Stand-up Comedy Gala',
      venue: 'NCPA Theatre, Mumbai',
      category: 'theatre',
      eventDate: daysFromNow(35, 15),
      ticketPrice: '850.00',
      seatsAvailable: 25,
      status: 'active',
      purpose: 'Has only a user-cancelled booking: tests DELETE -> 409 (booking history protection)',
    },
    {
      eventCode: 'EVT-VIP-01',
      name: 'Grand Opera & Symphony Gala',
      venue: 'Royal Opera House, Mumbai',
      category: 'theatre',
      eventDate: daysFromNow(60, 14),
      ticketPrice: '12000.00',
      seatsAvailable: 15,
      status: 'active',
      purpose: 'High-price VIP event (₹12,000.00) for minPrice/maxPrice & startDate/endDate range filtering',
    },
    {
      eventCode: 'EVT-PAST-01',
      name: 'Winter Tech Hackathon',
      venue: 'BIEC Convention Center, Bengaluru',
      category: 'conference',
      eventDate: daysFromNow(-5, 10),
      ticketPrice: '1200.00',
      seatsAvailable: 20,
      status: 'active',
      purpose: 'Past event: hidden from list/search, GET /:id -> 200; book/add-seats/cancel event/cancel booking -> 409',
    },
    {
      eventCode: 'EVT-CANCELLED-01',
      name: 'Monsoon Music Carnival',
      venue: 'Jawaharlal Nehru Stadium, Delhi',
      category: 'concert',
      eventDate: daysFromNow(20, 14),
      ticketPrice: '999.00',
      seatsAvailable: 15,
      status: 'cancelled',
      purpose: 'Already cancelled event: hidden from list/search, GET /:id -> 200; PUT/add-seats/cancel/book -> 409',
    },
  ];

  const bookings: SeedBookingDef[] = [
    {
      id: BOOKING_IDS.aliceConfirmedConcert,
      userKey: 'alice',
      eventCode: 'EVT-CONCERT-01',
      tickets: 2,
      // Intentionally booked at old price ₹500.00 before event price increased to ₹750.00
      totalPrice: '1000.00',
      bookedAt: hoursAgo(48),
      status: 'confirmed',
      purpose: 'Confirmed upcoming booking (historical totalPrice ₹1000 vs current ₹750/ticket); cancel happy path or Bob -> 403',
    },
    {
      id: BOOKING_IDS.aliceConfirmedCancelTarget,
      userKey: 'alice',
      eventCode: 'EVT-CANCEL-ME',
      tickets: 2,
      totalPrice: '3000.00',
      bookedAt: hoursAgo(36),
      status: 'confirmed',
      purpose: 'Confirmed booking on EVT-CANCEL-ME (will be auto-cancelled & refunded when admin cancels event)',
    },
    {
      id: BOOKING_IDS.aliceCancelledOnCancelTarget,
      userKey: 'alice',
      eventCode: 'EVT-CANCEL-ME',
      tickets: 1,
      totalPrice: '1500.00',
      bookedAt: hoursAgo(72),
      status: 'cancelled',
      purpose: 'Already-cancelled booking on EVT-CANCEL-ME (skipped on admin cancel; double-cancel -> 409)',
    },
    {
      id: BOOKING_IDS.aliceCancelledOnlyEvent,
      userKey: 'alice',
      eventCode: 'EVT-CANCEL-ONLY-01',
      tickets: 2,
      totalPrice: '1700.00',
      bookedAt: hoursAgo(60),
      status: 'cancelled',
      purpose: 'User-cancelled booking without refund; double-cancel -> 409 & blocks DELETE on EVT-CANCEL-ONLY-01',
    },
    {
      id: BOOKING_IDS.alicePastEvent,
      userKey: 'alice',
      eventCode: 'EVT-PAST-01',
      tickets: 1,
      totalPrice: '1200.00',
      bookedAt: hoursAgo(168),
      status: 'confirmed',
      purpose: 'Confirmed booking on past event (POST /api/bookings/:id/cancel -> 409; Cancel button hidden in UI)',
    },
    {
      id: BOOKING_IDS.aliceRefundedProcessed,
      userKey: 'alice',
      eventCode: 'EVT-CANCELLED-01',
      tickets: 3,
      totalPrice: '2997.00',
      bookedAt: hoursAgo(96),
      status: 'cancelled',
      purpose: 'Admin-cancelled event booking with PROCESSED refund (shows Event Cancelled + Refund processed badge)',
    },
    {
      id: BOOKING_IDS.bobConfirmedConcert,
      userKey: 'bob',
      eventCode: 'EVT-CONCERT-01',
      tickets: 3,
      totalPrice: '2250.00',
      bookedAt: hoursAgo(24),
      status: 'confirmed',
      purpose: 'Bob confirmed booking on EVT-CONCERT-01 (test Alice attempting to cancel Bob booking -> 403)',
    },
    {
      id: BOOKING_IDS.bobConfirmedCancelTarget,
      userKey: 'bob',
      eventCode: 'EVT-CANCEL-ME',
      tickets: 1,
      totalPrice: '1500.00',
      bookedAt: hoursAgo(20),
      status: 'confirmed',
      purpose: 'Bob confirmed booking on EVT-CANCEL-ME (will be auto-cancelled & refunded when admin cancels event)',
    },
    {
      id: BOOKING_IDS.bobConfirmedFreeEvent,
      userKey: 'bob',
      eventCode: 'EVT-FREE-01',
      tickets: 2,
      totalPrice: '0.00',
      bookedAt: hoursAgo(12),
      status: 'confirmed',
      purpose: 'Bob free-event booking (totalPrice = ₹0.00)',
    },
    {
      id: BOOKING_IDS.bobRefundedPending,
      userKey: 'bob',
      eventCode: 'EVT-CANCELLED-01',
      tickets: 1,
      totalPrice: '999.00',
      bookedAt: hoursAgo(90),
      status: 'cancelled',
      purpose: 'Admin-cancelled event booking with PENDING refund (tests pending refund status rendering)',
    },
  ];

  const refunds: SeedRefundDef[] = [
    {
      id: REFUND_IDS.aliceProcessed,
      bookingId: BOOKING_IDS.aliceRefundedProcessed,
      userKey: 'alice',
      amount: '2997.00',
      status: 'processed',
      reason: 'event_cancelled',
      createdAt: hoursAgo(40),
    },
    {
      id: REFUND_IDS.bobPending,
      bookingId: BOOKING_IDS.bobRefundedPending,
      userKey: 'bob',
      amount: '999.00',
      status: 'pending',
      reason: 'event_cancelled',
      createdAt: hoursAgo(40),
    },
  ];

  const userIds = new Map<SeedUserDef['key'], string>();
  const eventIds = new Map<string, string>();

  await withTransaction(async (client) => {
    if (shouldReset) {
      await client.query('TRUNCATE TABLE refunds, bookings, events, users RESTART IDENTITY CASCADE;');
      console.log('Reset development database tables before seeding demo data.\n');
    }

    for (const user of users) {
      const id = await ensureUser(client, user);
      userIds.set(user.key, id);
    }

    for (const event of events) {
      const id = await ensureEvent(client, event);
      eventIds.set(event.eventCode, id);
    }

    for (const booking of bookings) {
      const userId = userIds.get(booking.userKey)!;
      const eventId = eventIds.get(booking.eventCode)!;
      await ensureBooking(client, booking, userId, eventId);
    }

    for (const refund of refunds) {
      const userId = userIds.get(refund.userKey)!;
      await ensureRefund(client, refund, userId);
    }
  });

  console.log('=== Demo Seed Complete ===\n');

  console.log('Users:');
  for (const user of users) {
    console.log(
      `  [${user.role.toUpperCase()}] ${user.email} / ${user.password}  (id: ${userIds.get(user.key)})`,
    );
    console.log(`          -> ${user.purpose}`);
  }

  console.log('\nEvents:');
  for (const event of events) {
    console.log(
      `  ${event.eventCode.padEnd(18)} | ${event.status.padEnd(9)} | seats: ${String(event.seatsAvailable).padStart(3)} | ₹${event.ticketPrice.padStart(8)} | id: ${eventIds.get(event.eventCode)}`,
    );
    console.log(`          -> ${event.purpose}`);
  }

  console.log('\nBookings:');
  for (const booking of bookings) {
    console.log(
      `  ${booking.id} | ${booking.userKey.padEnd(7)} | ${booking.eventCode.padEnd(18)} | ${booking.status.padEnd(9)} | qty: ${booking.tickets} | ₹${booking.totalPrice}`,
    );
    console.log(`          -> ${booking.purpose}`);
  }

  console.log('\nTip: Re-run with "-- --reset" (e.g. `npm --prefix backend run seed:demo -- --reset`) to wipe and restore clean demo data.');
}

seedDemo()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('Demo seed failed:', err);
    await closePool();
    process.exit(1);
  });
