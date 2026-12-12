# Event Ticket Booking System — As-Built Technical Specification (`spec.md`)

This document describes the exact current implementation of the **Event Ticket Booking System** as verified directly from the codebase.

---

## 1. Architecture & Repository Structure

The repository is organized as a two-package workspace (`backend/` and `frontend/`) with a shared Docker Compose PostgreSQL setup at the root.

```text
assesment/
├── .github/workflows/ci.yml         # GitHub Actions CI (backend + Postgres 16 service, frontend)
├── docker-compose.yml               # PostgreSQL 16 (postgres:16-alpine) container on port 5432
├── docker/init-dbs.sql              # Creates event_booking_test alongside event_booking
├── .gitignore                       # Ignores node_modules, dist, coverage, *.tsbuildinfo, .env*
├── README.md                        # Setup guide, API overview, and "My AI Usage" section
├── requirements.md                  # Project requirements
├── spec.md                          # This as-built technical specification
├── backend/
│   ├── package.json                 # Express 5, TypeScript 5.8, pg 8.14, Zod 3.24, Vitest 3
│   ├── tsconfig.json                # NodeNext ESM, strict mode, src/ -> dist/
│   ├── vitest.config.ts             # Sequential execution (fileParallelism: false), v8 coverage
│   ├── .env.example                 # Template for backend environment variables
│   ├── migrations/                  # 001_create_users.sql .. 004_create_refunds.sql
│   ├── src/
│   │   ├── app.ts                   # Express app factory (createApp, createCorsOptions, exported app)
│   │   ├── server.ts                # HTTP listener on env.PORT
│   │   ├── config/
│   │   │   ├── env.ts               # Zod-validated env + TEST_DATABASE_URL isolation guard
│   │   │   └── db.ts                # pg Pool (createPoolConfig SSL support) + withTransaction() + closePool()
│   │   ├── db/
│   │   │   ├── migrate.ts           # Ordered SQL migration runner (schema_migrations table)
│   │   │   ├── seed.ts              # Idempotent admin user seed script
│   │   │   └── seed-demo.ts         # Idempotent demo data seed script (admin, Alice, Charlie, events, bookings)
│   │   ├── errors/app-error.ts      # AppError + 400, 401, 403, 404, 409 subclasses
│   │   ├── middleware/
│   │   │   ├── auth.middleware.ts   # requireAuth (Bearer JWT) & requireAdmin (role === 'admin')
│   │   │   ├── validate.middleware.ts # Zod validation for body/query/params
│   │   │   └── error.middleware.ts  # Centralized JSON error serializer
│   │   ├── types/express.d.ts       # Express Request.user augmentation
│   │   └── modules/
│   │       ├── auth/                # auth.{schema,repository,service,controller,routes}.ts
│   │       ├── events/              # events.{schema,repository,service,controller,routes}.ts
│   │       └── bookings/            # bookings.{pricing,schema,repository,service,controller,routes}.ts
│   └── tests/
│       ├── helpers/                 # test-db.ts, auth-helper.ts
│       ├── unit/                    # auth.middleware.test.ts, bookings.pricing.test.ts
│       └── integration/             # health, auth, events, bookings, bookings.concurrency
└── frontend/
    ├── package.json                 # React 19, React Router 7, Vite 6, Tailwind CSS 4, Vitest 3
    ├── vercel.json                  # SPA rewrite rule for client-side routes on Vercel
    ├── .env.example                 # Documents optional VITE_API_URL for deployed backend origin
    ├── vite.config.ts               # Port 5173, proxies /api -> http://localhost:4000
    ├── vitest.config.ts             # jsdom environment + @testing-library/jest-dom setup
    └── src/
        ├── vite-env.d.ts            # Vite client & import.meta.env type declarations
        ├── main.tsx                 # BrowserRouter entry point
        ├── App.tsx                  # ThemeProvider, LanguageProvider, AuthProvider, Routes
        ├── types.ts                 # Shared TypeScript DTO interfaces
        ├── api/client.ts            # Fetch client, resolveApiUrl (VITE_API_URL), Bearer token injection, 401 handler, formatRupees (₹)
        ├── context/
        │   ├── AuthContext.tsx      # localStorage-backed JWT/user state + logout
        │   ├── ThemeContext.tsx     # Light/dark theme state (app_theme, html.dark)
        │   └── LanguageContext.tsx  # i18n state & dictionaries (en, hi, es; app_language)
        ├── components/              # Navbar, Icons, AuthLayout, EventCard, BookingModal, EventFormModal, AddSeatsModal, EntryPassModal
        ├── pages/                   # LoginPage, RegisterPage, EventsPage, MyBookingsPage
        └── __tests__/               # setup.ts, api-client, auth, events-and-booking, my-bookings, theme-and-language
```

---

## 2. Environment, Infrastructure & DB Isolation

### Docker PostgreSQL (`docker-compose.yml` & `docker/init-dbs.sql`)
- Service `postgres` runs `postgres:16-alpine` as container `event_booking_postgres` on `localhost:5432` with persistent volume `postgres_data`.
- Default credentials: `postgres` / `postgres`.
- Creates two separate databases:
  - `event_booking` (via `POSTGRES_DB`) — development/runtime database.
  - `event_booking_test` (via `docker/init-dbs.sql`) — isolated test database.

### Backend Environment Variables (`backend/src/config/env.ts`)
Validated at startup with Zod (process exits with code `1` on invalid config):

| Variable | Type / Rule | Default |
| :--- | :--- | :--- |
| `NODE_ENV` | `'development' \| 'test' \| 'production'` | `'development'` |
| `PORT` | Positive integer | `4000` |
| `DATABASE_URL` | Required non-empty string | — |
| `TEST_DATABASE_URL` | Optional string (required in test mode) | — |
| `DATABASE_SSL` | Optional `'true' \| 'false'` (auto-enabled in `production` or `sslmode=require`) | — |
| `CORS_ORIGIN` | Optional comma-separated allowed origins (open CORS if unset/`*`) | — |
| `JWT_SECRET` | String, min 16 chars | — |
| `JWT_EXPIRES_IN` | String | `'1d'` |
| `ADMIN_NAME` | Non-empty string | `'System Admin'` |
| `ADMIN_EMAIL` | Valid email | `'admin@example.com'` |
| `ADMIN_PASSWORD` | String, min 8 chars | `'AdminPassword123!'` |

### Test Database Isolation Guardrails
- `getTestDatabaseUrl()` in `backend/src/config/env.ts` **throws an error** if:
  1. `TEST_DATABASE_URL` is missing/empty, OR
  2. `TEST_DATABASE_URL === DATABASE_URL`.
- `getDatabaseUrl()` returns `getTestDatabaseUrl()` whenever `NODE_ENV === 'test'`.
- `backend/src/db/migrate.ts --test` uses `getTestDatabaseUrl()`.
- `backend/tests/helpers/test-db.ts` enforces `env.NODE_ENV === 'test'` and calls `getTestDatabaseUrl()` before running migrations (`setupTestDb`) or truncating tables (`resetTestDb`).

### CI/CD (`.github/workflows/ci.yml`)
Runs on `push` and `pull_request` to `main`:
- **`backend`**: Spins up a `postgres:16-alpine` service container (`event_booking`), creates the isolated `event_booking_test` database (`TEST_DATABASE_URL !== DATABASE_URL`), and runs `npm --prefix backend ci`, `build`, `migrate:test`, and `test`.
- **`frontend`**: Runs `npm --prefix frontend ci`, `test`, and `build`.
- **`deploy`**: Runs only on `push` to `main` after `backend` and `frontend` pass (`needs: [backend, frontend]`), triggering `BACKEND_DEPLOY_HOOK_URL` and `VERCEL_DEPLOY_HOOK_URL` via `curl -fsSL -X POST` when those repository secrets are configured.

---

## 3. Database Schema (PostgreSQL)

Migrations are tracked in `schema_migrations (filename PRIMARY KEY, applied_at TIMESTAMPTZ)` and executed transactionally in filename order by `backend/src/db/migrate.ts`.

### Custom Enums
- `user_role`: `'user' | 'admin'`
- `event_status`: `'active' | 'cancelled'`
- `booking_status`: `'confirmed' | 'cancelled'`
- `refund_status`: `'pending' | 'processed'`

### Tables, Constraints & Indexes

#### 1. `users` (`001_create_users.sql`)
Requires `pgcrypto` extension (`gen_random_uuid()`).
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `name VARCHAR(120) NOT NULL`
- `email VARCHAR(255) NOT NULL UNIQUE`
- `password_hash TEXT NOT NULL`
- `role user_role NOT NULL DEFAULT 'user'`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

#### 2. `events` (`002_create_events.sql`)
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `event_code VARCHAR(64) NOT NULL UNIQUE`
- `name VARCHAR(200) NOT NULL`
- `venue VARCHAR(200) NOT NULL`
- `category VARCHAR(100) NOT NULL`
- `event_date TIMESTAMPTZ NOT NULL`
- `ticket_price NUMERIC(10, 2) NOT NULL CHECK (ticket_price >= 0)`
- `seats_available INTEGER NOT NULL CHECK (seats_available >= 0)`
- `status event_status NOT NULL DEFAULT 'active'`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** `idx_events_status_event_date (status, event_date)`, `idx_events_category (LOWER(category))`, `idx_events_ticket_price (ticket_price)`

#### 3. `bookings` (`003_create_bookings.sql`)
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT`
- `event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT`
- `tickets INTEGER NOT NULL CHECK (tickets >= 1)`
- `total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0)`
- `booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- `status booking_status NOT NULL DEFAULT 'confirmed'`
- **Indexes:** `idx_bookings_user_id (user_id, booked_at DESC)`, `idx_bookings_event_id_status (event_id, status)`

#### 4. `refunds` (`004_create_refunds.sql`)
- `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
- `booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE RESTRICT`
- `user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT`
- `amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0)`
- `status refund_status NOT NULL DEFAULT 'processed'`
- `reason TEXT NOT NULL`
- `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
- **Indexes:** `idx_refunds_user_id (user_id, created_at DESC)`

### Seeding (`backend/src/db/seed.ts`)
- Hashes `env.ADMIN_PASSWORD` with bcrypt (10 rounds) and runs `INSERT INTO users (...) VALUES (..., 'admin') ON CONFLICT (email) DO NOTHING`.

---

## 4. Backend REST API Specification

Base URL: `http://localhost:4000` (Express 5 with `cors()` and `express.json()`).

### Standard Error Response (`error.middleware.ts`)
All handled `AppError` exceptions return:
```json
{
  "error": "Human-readable error message",
  "details": [{ "path": "field", "message": "Validation message" }]
}
```
(`details` is included when provided, such as on Zod `400` validation failures). Unmatched routes return `404 { "error": "Route not found" }`. Unhandled errors return `500 { "error": "Internal server error" }`.

### Middleware
- `requireAuth`: Requires `Authorization: Bearer <jwt>`. Verifies signature/expiration with `env.JWT_SECRET` and validates `sub` (string), `email` (string), and `role` (`'user' | 'admin'`). Attaches `req.user = { id, email, role }`. Returns `401` on failure.
- `requireAdmin`: Requires `req.user.role === 'admin'`. Returns `401` if unauthenticated, `403` if non-admin.
- `validate(schema, target)`: Runs Zod `safeParse` against `body`, `query`, or `params`; replaces `req.body` with parsed data when `target === 'body'`. Returns `400` with `details` on failure.

### Endpoints

#### Health
- **`GET /api/health`** (Public) → `200 { "status": "ok" }`

#### Auth (`/api/auth`)
- **`POST /api/auth/register`** (Public)
  - Body: `{ name: string (1–120), email: valid email (max 255), password: string (8–128) }`. Extra fields (such as `role`) are stripped by Zod.
  - Behavior: Lowercases email, rejects duplicates (`409`), hashes password with bcrypt (10 rounds), always inserts `role = 'user'`, signs JWT (`{ sub, email, role }`).
  - Response: `201 { user: { id, name, email, role, createdAt }, token }`
- **`POST /api/auth/login`** (Public)
  - Body: `{ email: valid email, password: string (min 1) }`.
  - Behavior: Case-insensitive email lookup, bcrypt verification. Returns `401` for unknown email or invalid password.
  - Response: `200 { user: { id, name, email, role, createdAt }, token }`

#### Events (`/api/events` — All routes require `requireAuth`)
Event DTO shape:
```json
{
  "id": "uuid",
  "eventCode": "string",
  "name": "string",
  "venue": "string",
  "category": "string",
  "eventDate": "ISO-8601 UTC string",
  "ticketPrice": 50,
  "seatsAvailable": 100,
  "status": "active",
  "createdAt": "ISO-8601 UTC string",
  "updatedAt": "ISO-8601 UTC string"
}
```
- **`GET /api/events`** (Auth) → `200 EventDto[]` where `status = 'active' AND event_date > NOW()`, ordered by `event_date ASC`.
- **`GET /api/events/search`** (Auth, mounted before `/:id`)
  - Optional query params: `name`, `venue`, `category` (case-insensitive `ILIKE %...%`), `startDate` (`>=`), `endDate` (`<=`), `minPrice` (`>=`), `maxPrice` (`<=`).
  - Always filters `status = 'active' AND event_date > NOW()`, combines provided filters with `AND`, ordered by `event_date ASC`.
  - Response: `200 EventDto[]`.
- **`GET /api/events/:id`** (Auth, UUID param) → `200 EventDto` or `404`.
- **`POST /api/events`** (Admin)
  - Body: `{ eventCode, name, venue, category, eventDate (ISO), ticketPrice (>= 0), seatsAvailable (int >= 0) }`.
  - Rejects `eventDate <= now` (`400`) and duplicate `eventCode` (`409`).
  - Response: `201 EventDto`.
- **`PUT /api/events/:id`** (Admin, UUID param)
  - Body: Strict object (`.strict()`) with at least one of `{ eventCode, name, venue, category, eventDate, ticketPrice }`. Passing `seatsAvailable` or unknown keys is rejected with `400`.
  - Rejects missing event (`404`), `status === 'cancelled'` (`409`), `eventDate <= now` (`400`), duplicate `eventCode` (`409`).
  - Response: `200 EventDto`.
- **`POST /api/events/:id/add-seats`** (Admin, UUID param)
  - Body: `{ seats: integer >= 1 }`.
  - Runs inside `withTransaction` with `SELECT * FROM events WHERE id = $1 FOR UPDATE`.
  - Rejects missing event (`404`), `cancelled` event (`409`), or past event (`409`). Increments `seats_available`.
  - Response: `200 EventDto`.
- **`POST /api/events/:id/cancel`** (Admin, UUID param)
  - Runs inside `withTransaction` with `SELECT * FROM events WHERE id = $1 FOR UPDATE`.
  - Rejects missing event (`404`), already `cancelled` (`409`), or started event (`409`).
  - Sets `events.status = 'cancelled'`, updates all `confirmed` bookings for the event to `status = 'cancelled'`, and inserts a `refunds` row (`amount = booking.total_price`, `status = 'processed'`, `reason = 'event_cancelled'`) for each affected booking (already-cancelled bookings are skipped).
  - Response: `200 { event: EventDto, cancelledBookingsCount: number, totalRefundedAmount: number }`.
- **`DELETE /api/events/:id`** (Admin, UUID param)
  - Rejects missing event (`404`) or any event with existing bookings (`409`, enforced by service count check and FK `ON DELETE RESTRICT`).
  - Response: `200 { "message": "Event deleted" }`.

#### Bookings (`/api/events/:id/book` and `/api/bookings/*` — All routes require `requireAuth`)
- **`POST /api/events/:id/book`** (Standard `user` only via `requireUser`, UUID param)
  - Rejects `admin` users (`403`).
  - Body: `{ tickets: integer >= 1 }`.
  - Runs inside `withTransaction` with `SELECT * FROM events WHERE id = $1 FOR UPDATE`.
  - Rejects missing event (`404`), `cancelled` event (`409`), started event (`409`), or `tickets > seats_available` (`409`).
  - Computes exact total via `calculateTotalPrice(ticketPrice, tickets)` (`Math.round(ticketPrice * 100) * tickets / 100`), decrements `seats_available`, and inserts a `confirmed` booking storing `total_price`.
  - Response: `201 { id, userId, eventId, tickets, totalPrice, bookedAt, status: 'confirmed' }`.
- **`GET /api/bookings/me`** (Auth)
  - Queries `bookings` for `req.user.id` with `INNER JOIN events` and `LEFT JOIN refunds`, ordered by `booked_at DESC`.
  - Response: `200 UserBookingWithDetailsDto[]`, each containing `event` (`id, eventCode, name, venue, category, eventDate, ticketPrice, status`) and `refund` (`null` or `{ id, amount, status, reason, createdAt }`).
- **`POST /api/bookings/:id/cancel`** (Auth, UUID param)
  - Runs inside `withTransaction`:
    1. Locks booking row (`SELECT * FROM bookings WHERE id = $1 FOR UPDATE`). Rejects missing (`404`), non-owner (`403`), or already `cancelled` (`409`).
    2. Locks event row (`SELECT * FROM events WHERE id = $1 FOR UPDATE`). Rejects if event has already started (`409`).
    3. Marks booking `status = 'cancelled'` and increments `events.seats_available` by `booking.tickets`.
  - Response: `200 BookingDto`.

---

## 5. Frontend SPA Specification (`frontend/`)

Built with React 19, TypeScript, Vite 6, Tailwind CSS v4, and React Router v7. Dev server runs on `http://localhost:5173` and proxies `/api` to `http://localhost:4000`. In production (Vercel), `frontend/vercel.json` rewrites all routes (`/(.*)`) to `/index.html` for React Router SPA navigation, and `resolveApiUrl` in `src/api/client.ts` prefixes API requests with `VITE_API_URL` (trailing slashes normalized) when set, falling back to relative `/api/...` paths when unset.

### Routing & Session Handling (`App.tsx`, `AuthContext.tsx`, `api/client.ts`)
- Session state is persisted in `localStorage` under keys `auth_token` and `auth_user`.
- `api/client.ts` attaches `Authorization: Bearer <token>` on authenticated calls and invokes `AuthContext.logout()` automatically on any `401` response from a protected API call.
- Currency formatting uses `formatRupees(amount)` → `₹${amount.toFixed(2)}`.
- Routes:
  - `/login` (`PublicOnlyRoute`) → `LoginPage` (redirects authenticated users to `/`)
  - `/register` (`PublicOnlyRoute`) → `RegisterPage` (redirects authenticated users to `/`)
  - `/` (`ProtectedRoute`) → `EventsPage` (redirects unauthenticated users to `/login`)
  - `/bookings` (`ProtectedRoute`) → `MyBookingsPage` (redirects unauthenticated users to `/login`)
  - `*` → redirects to `/`

### Pages & Components
- **`ThemeContext.tsx` & `LanguageContext.tsx`**:
  - Class-based dark/light theme (`@custom-variant dark` in `index.css`) toggling `html.dark` and persisting `app_theme` in `localStorage`.
  - Language switcher supporting English (`en`), Hindi (`hi`), and Spanish (`es`), persisting `app_language` in `localStorage` and updating `document.documentElement.lang`.
- **`Navbar.tsx`**: Visible only when authenticated; shows brand (`EventTix`), `Events` and `My Bookings` nav links, language selector, dark/light theme toggle, user initials/name/email, `Admin` badge (when `role === 'admin'`), and `Log out` button.
- **`AuthLayout.tsx`, `LoginPage.tsx` & `RegisterPage.tsx`**: Shared split-screen showcase + form card (`AuthLayout`) with theme toggle, language selector, translated copy, inline error banners, loading states, and a localized Demo Accounts quick-fill box on `LoginPage` (Admin, User Alice, User Charlie Empty State).
- **`EventsPage.tsx` & `EventCard.tsx`**:
  - Displays hero banner (with localized `events shown` and `seats available` pills) and floating search/filter bar (row 1: `name`, `appearance-none` **City** dropdown with right chevron — populated from default Indian cities + dynamically extracted event venue cities, localized via `t.events.cities` with fallback to raw city name while keeping canonical English values for `GET /api/events/search?venue=<city>` — `venue`, `category`; row 2: `startDate`, `endDate`, `minPrice`, `maxPrice`, `Reset`, `Search`).
  - Renders category-themed `EventCard` items (`data-testid="event-card-<id>"`) with localized category badge (`concert`, `conference`, `sports`, `theatre`), high-contrast dark-pill event code, locale-formatted calendar chip and date/time, `₹` ticket price (`Free` localized), and remaining seats badge.
  - **Book** button is hidden when logged in as `admin`; for standard users it is disabled with label `Sold Out`, `Started`, or `Cancelled` when unbookable, and opens `BookingModal` when enabled.
  - When `isAdmin` is true, renders `Create Event` button in the header and `Edit`, `Add Seats`, `Cancel Event` (with `window.confirm`), and `Delete` (with `window.confirm`) controls on each card (hidden for standard users).
- **`BookingModal.tsx`**: Quantity input (`1` to `event.seatsAvailable`), live `₹` total price preview, submits `POST /api/events/:id/book`, and refreshes the event list.
- **`EventFormModal.tsx`**: Dual-mode create/edit modal for Admins; omits `seatsAvailable` when editing (matching backend read-only rule).
- **`AddSeatsModal.tsx`**: Admin modal to submit `POST /api/events/:id/add-seats`.
- **`EntryPassModal.tsx`**: Venue Entry Pass modal (using `qrcode.react` `QRCodeSVG`) encoding `{ bookingId, eventId, eventCode, tickets }` as a scannable QR code alongside event code, venue, date/time, ticket count, status, and Booking ID with **Copy ID**.
- **`MyBookingsPage.tsx`**:
  - Renders booking cards (`data-testid="booking-card-<id>"`) with unique `Booking ID` (monospace, `select-all`), booking status badge (`confirmed`/`cancelled`), `Event Cancelled` badge when `booking.event.status === 'cancelled'`, ticket count, `₹` total price, booking date, and refund badge (`Refund <status> (₹<amount>)`) when `booking.refund` is present.
  - Renders **View Entry Pass** (opening `EntryPassModal`) and **Cancel Booking** (prompting `window.confirm` before cancelling) buttons only when `booking.status === 'confirmed'`, `booking.event.status === 'active'`, and `eventDate > now`.

---

## 6. Automated Test Suite & Scripts

Total automated tests: **86 tests across 13 test files** (62 backend + 24 frontend).

### Backend (`backend/vitest.config.ts`)
Runs sequentially (`fileParallelism: false`) against `TEST_DATABASE_URL` with per-test `TRUNCATE TABLE refunds, bookings, events, users RESTART IDENTITY CASCADE` for integration tests.
- `tests/unit/deployment.config.test.ts` — 9 tests (`createCorsOptions` & CORS enforcement, `createPoolConfig` SSL defaults/overrides, production `migrate:prod`/`seed:prod`/`seed:demo:prod` scripts, and `.github/workflows/ci.yml` CD `deploy` job)
- `tests/integration/health.test.ts` — 2 tests (`GET /api/health`, PostgreSQL migrated tables)
- `tests/unit/auth.middleware.test.ts` — 7 tests (`requireAuth` & `requireAdmin` edge cases)
- `tests/integration/auth.api.test.ts` — 9 tests (register, bcrypt hash, forced user role, duplicate `409`, login user/admin, invalid credentials `401`, validation `400`)
- `tests/integration/events.api.test.ts` — 18 tests (auth/admin guards, CRUD, search `AND` filters, read-only `seatsAvailable`, past-date/cancelled `PUT` guards, `add-seats`, `cancel` with cascading booking cancellation & refunds, `DELETE` booking protection)
- `tests/unit/bookings.pricing.test.ts` — 2 tests (cent-safe pricing & invalid input errors)
- `tests/integration/bookings.api.test.ts` — 14 tests (auth guards, admin `403` book rejection, booking & seat decrement, validation `400`/`409`/`404`, historical `totalPrice`, `/bookings/me` with event status & refunds, owner-only cancel, double-cancel `409`, past-event cancel `409`)
- `tests/integration/bookings.concurrency.test.ts` — 1 test (5 concurrent 2-ticket bookings against 4 seats → 2 succeed, 3 return `409`, final `seats_available === 0`)

### Frontend (`frontend/vitest.config.ts`)
Runs in `jsdom` with `@testing-library/react`, `@testing-library/user-event`, and mocked `fetch`.
- `src/__tests__/api-client.test.ts` — 4 tests (`resolveApiUrl` relative fallback, `VITE_API_URL` trailing-slash normalization, `api.login` base URL prefixing, and `vercel.json` SPA rewrite config)
- `src/__tests__/auth.test.tsx` — 5 tests (unauthenticated redirect, login flow, `401` error display, register flow, and demo accounts quick-fill buttons)
- `src/__tests__/events-and-booking.test.tsx` — 8 tests (event list & disabled states, `₹` booking modal preview & seat refresh, search query params, role-gated admin controls, hiding `Book` button for admins, city dropdown filtering, `window.confirm` checks on admin cancel/delete, and UI layout/contrast checks for city select, event code pill, and second-row price inputs)
- `src/__tests__/my-bookings.test.tsx` — 2 tests (booking statuses, `Event Cancelled` + `₹` refund display, conditional `Cancel Booking` action with `window.confirm`, unique Booking ID visibility, and scannable Venue Entry QR Pass modal)
- `src/__tests__/theme-and-language.test.tsx` — 5 tests (dark/light theme toggle + `localStorage` persistence, English/Hindi/Spanish language switching + `localStorage` persistence, localized city dropdown + active city badge with raw-name fallback and canonical search values, translated hero pills/`Free` label/My Bookings summary pills, and localized category pills + locale-formatted card month chips)

### Available Commands
| Scope | Command | Purpose |
| :--- | :--- | :--- |
| Root | `docker compose up -d` | Start PostgreSQL (`event_booking` + `event_booking_test`) |
| Backend | `npm --prefix backend run migrate` / `migrate:prod` / `migrate:test` | Apply SQL migrations to dev / prod (`dist/`) / test DB |
| Backend | `npm --prefix backend run seed` / `seed:prod` / `seed:demo` / `seed:demo:prod` | Seed admin or demo dataset (`src/` via `tsx` or `dist/` via `node`) |
| Backend | `npm --prefix backend run dev` / `build` / `start` | Run dev server / compile TS / run `dist/server.js` |
| Backend | `npm --prefix backend test` / `test:unit` / `test:integration` / `test:coverage` | Run Vitest suites & coverage |
| Frontend | `npm --prefix frontend run dev` / `build` / `preview` | Run Vite dev server / production build / preview |
| Frontend | `npm --prefix frontend test` / `test:watch` | Run Vitest + RTL tests |

---

## 7. Current Scope & Notable Implementation Details

- **Refund Processing:** Admin event cancellation records refunds directly in the `refunds` table with `status = 'processed'` and `reason = 'event_cancelled'`. No external payment gateway integration is included.
- **Event Visibility:** `GET /api/events` and `GET /api/events/search` return only `active` upcoming events (`status = 'active' AND event_date > NOW()`). Once cancelled by an admin, an event no longer appears in the upcoming events list, while affected users continue to see it and its refund details under **My Bookings** (`GET /api/bookings/me`).
- **Event Deletion:** Because `bookings.event_id` uses `ON DELETE RESTRICT` and `deleteEvent` checks total bookings for the event, any event with booking history (confirmed or cancelled) cannot be hard-deleted (`409 Conflict`), preserving audit/refund records.
- **Pagination:** `GET /api/events`, `GET /api/events/search`, and `GET /api/bookings/me` currently return full arrays without pagination.
- **Client Token Storage:** JWTs are stored in `localStorage` (`auth_token`) rather than `HttpOnly` cookies.
