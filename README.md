# Event Ticket Booking System

[![CI](https://github.com/vanillabear2307/assesment/actions/workflows/ci.yml/badge.svg)](https://github.com/vanillabear2307/assesment/actions/workflows/ci.yml)

A full-stack **Event Ticket Booking System** built with **Node.js, TypeScript, Express, PostgreSQL, React, and Tailwind CSS** using strict **Red–Green–Refactor Test-Driven Development (TDD)**.

---

## Features

- **Authentication & Authorization:** User registration and login with bcrypt password hashing and JWT authentication; standard `user` role enforced on self-registration, with Admin accounts provisioned via database seeding.
- **Events Management:**
  - Protected event listing (`GET /api/events`), multi-criteria `AND` search (`GET /api/events/search`), and single-event lookup (`GET /api/events/:id`).
  - Admin-only creation, editing (with read-only `seatsAvailable`, past-date `400`, and cancelled-event `409` guards), seat additions (`POST /api/events/:id/add-seats`), deletion protection (`409 Conflict` when bookings exist), and event cancellation (`POST /api/events/:id/cancel`) that atomically cancels all confirmed bookings and creates refund records.
- **Bookings & Concurrency Safety:**
  - Transactional ticket booking (`POST /api/events/:id/book`) and owner-only cancellation (`POST /api/bookings/:id/cancel`) using PostgreSQL `SELECT ... FOR UPDATE` row-level locking to prevent overselling.
  - Historical `totalPrice` preservation and exact cent-level pricing calculations.
  - `GET /api/bookings/me` returning bookings with event status (`active` / `cancelled`) and any triggered refund details.
- **React + Tailwind CSS SPA:**
  - Login/Register pages with automatic redirect on unauthenticated/expired sessions (`401`).
  - Upcoming Events dashboard with search/filter bar, live Rupee (`₹`) booking total preview, disabled states for sold-out/past events, My Bookings page with cancellation and refund badges, and role-gated Admin modals.

---

## Tech Stack

- **Backend:** Node.js, TypeScript, Express 5, `pg` (`node-postgres`), Zod, bcrypt, `jsonwebtoken`
- **Database:** PostgreSQL 16 (via Docker Compose with separate `event_booking` dev and `event_booking_test` test databases)
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7
- **Testing:** Vitest, Supertest, React Testing Library, jsdom

---

## Getting Started

### 1. Prerequisites
- Node.js 20+ and npm
- Docker Desktop (for PostgreSQL)

### 2. Start PostgreSQL (Dev + Test Databases)
```bash
docker compose up -d
```
This starts `event_booking_postgres` on `localhost:5432` with both `event_booking` (dev) and `event_booking_test` (test) databases.

### 3. Configure Backend Environment
```bash
cp backend/.env.example backend/.env
```
Default seeded admin credentials (configurable in `backend/.env`):
- **Email:** `admin@example.com`
- **Password:** `AdminPassword123!`

### 4. Install Dependencies, Migrate, and Seed
```bash
npm --prefix backend install
npm --prefix frontend install

npm --prefix backend run migrate
npm --prefix backend run migrate:test
npm --prefix backend run seed
```

### 5. Run Development Servers
In two terminals:
```bash
# Terminal 1 — Backend API (http://localhost:4000)
npm --prefix backend run dev

# Terminal 2 — Frontend SPA (http://localhost:5173)
npm --prefix frontend run dev
```
The Vite dev server proxies `/api/*` requests to `http://localhost:4000`.

---

## Running Tests & Builds

```bash
# Backend unit, integration, and PostgreSQL concurrency tests (52 tests)
npm --prefix backend test

# Backend TypeScript build
npm --prefix backend run build

# Frontend component & integration tests (9 tests)
npm --prefix frontend test

# Frontend TypeScript & Vite production build
npm --prefix frontend run build
```

> **Test Database Isolation:** Running backend tests requires `TEST_DATABASE_URL` to be set and strictly different from `DATABASE_URL`; otherwise the test harness throws an error before touching any database.

---

## API Overview

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register standard `user` account |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT |
| `GET` | `/api/events` | Auth | List active upcoming events (sorted ascending) |
| `GET` | `/api/events/search` | Auth | Filter active upcoming events (`name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`) |
| `GET` | `/api/events/:id` | Auth | Get single event details |
| `POST` | `/api/events` | Admin | Create new event |
| `PUT` | `/api/events/:id` | Admin | Update event details (`seatsAvailable` read-only) |
| `POST` | `/api/events/:id/add-seats` | Admin | Increment `seatsAvailable` (transactional) |
| `POST` | `/api/events/:id/cancel` | Admin | Cancel event, cancel confirmed bookings, and create refund records |
| `DELETE` | `/api/events/:id` | Admin | Delete event (`409 Conflict` if bookings exist) |
| `POST` | `/api/events/:id/book` | Auth | Book tickets (`SELECT ... FOR UPDATE` row lock) |
| `GET` | `/api/bookings/me` | Auth | View logged-in user's bookings, event status, and refund details |
| `POST` | `/api/bookings/:id/cancel` | Auth | Cancel own booking before event start and restore seats |

---

## My AI Usage

### AI Tools Used
- **Google Antigravity** (agentic coding assistant)

### How I Used Them
- **Requirements Review & Refinement:** Reviewed the initial project specification with Google Antigravity to identify edge cases (such as concurrent booking overselling, event deletion with existing bookings, read-only `seatsAvailable` on `PUT`, UTC/decimal precision, and cascading admin event cancellation with refunds) before writing any code.
- **Architecture & Database Planning:** Collaborated on the two-package repository layout (`backend/` + `frontend/`), PostgreSQL schema (`users`, `events`, `bookings`, `refunds`) with SQL migrations and Docker Compose dev/test isolation guardrails, and the Vitest + Supertest testing setup.
- **Strict Red–Green–Refactor TDD:** For each phase (Auth, Events, Bookings & Concurrency, and Frontend SPA), I used Google Antigravity to draft failing unit/integration tests first, verified the RED test output, reviewed endpoint rules and commit messages, and then implemented the minimal GREEN code to pass every test.
- **Frontend Implementation & Verification:** Used Google Antigravity to scaffold the React + Tailwind CSS pages and modals (with Rupee `₹` currency formatting and role-gated Admin controls), run automated backend and frontend test suites, and verify production builds.
- **Human Oversight:** I reviewed all requirements, schema decisions, endpoint rules, test suites, and commit messages at every checkpoint before approving implementation or pushing commits.
