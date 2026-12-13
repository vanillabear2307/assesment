# Event Ticket Booking System

[![CI](https://github.com/vanillabear2307/assesment/actions/workflows/ci.yml/badge.svg)](https://github.com/vanillabear2307/assesment/actions/workflows/ci.yml)

**Live Demo:** [https://assesment-eight-roan.vercel.app/login](https://assesment-eight-roan.vercel.app/login)

A full-stack **Event Ticket Booking System** built with **Node.js, TypeScript, Express, PostgreSQL, React, and Tailwind CSS** using strict **Red–Green–Refactor Test-Driven Development (TDD)**.

---

## Features

- **Authentication & Authorization:** User registration and login with bcrypt password hashing and JWT authentication; standard `user` role enforced on self-registration, with Admin accounts provisioned via database seeding.
- **Events Management:**
  - Protected event listing (`GET /api/events`), multi-criteria `AND` search (`GET /api/events/search`), and single-event lookup (`GET /api/events/:id`).
  - Admin-only creation, editing (with read-only `seatsAvailable`, past-date `400`, and cancelled-event `409` guards), seat additions (`POST /api/events/:id/add-seats`), deletion protection (`409 Conflict` when bookings exist), and event cancellation (`POST /api/events/:id/cancel`) that atomically cancels all confirmed bookings and creates refund records.
- **Bookings & Concurrency Safety:**
  - Transactional ticket booking (`POST /api/events/:id/book`, restricted to standard `user` accounts — `admin` accounts receive `403 Forbidden`) and owner-only cancellation (`POST /api/bookings/:id/cancel`) using PostgreSQL `SELECT ... FOR UPDATE` row-level locking to prevent overselling.
  - Historical `totalPrice` preservation and exact cent-level pricing calculations.
  - `GET /api/bookings/me` returning bookings with event status (`active` / `cancelled`) and any triggered refund details.
- **React + Tailwind CSS SPA:**
  - Split-screen Login/Register pages with automatic redirect on unauthenticated/expired sessions (`401`).
  - **Dark / Light Theme** toggle (`ThemeContext`, `localStorage`-persisted with `color-scheme: dark` support) and **Multilingual i18n** switcher (`LanguageContext`: English, Hindi, and Spanish — translating UI copy, hero/summary pills, category pills, city dropdown labels with raw-name fallback, and locale-formatted card dates).
  - Upcoming Events dashboard with **City filter dropdown**, search/filter bar, category-themed event cards (`EventCard`), live Rupee (`₹`) booking total preview with quantity stepper, disabled states for sold-out/past events, and hidden Book button for admins.
  - My Bookings page displaying unique **Booking IDs**, cancellation & refund badges, scannable **Venue Entry QR Pass** modal (`EntryPassModal` via `qrcode.react`) for confirmed active bookings, and `window.confirm` confirmation prompts before cancelling a booking, cancelling an event, or deleting an event.

---

## Tech Stack

- **Backend:** Node.js, TypeScript, Express 5, `pg` (`node-postgres`), Zod, bcrypt, `jsonwebtoken`
- **Database:** PostgreSQL 16 (via Docker Compose with separate `event_booking` dev and `event_booking_test` test databases)
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, `qrcode.react`
- **Testing & CI:** Vitest, Supertest, React Testing Library, jsdom, GitHub Actions

---

## Screenshots

### Authentication (Login & Registration)
| Login | Registration |
| :---: | :---: |
| ![Login Page](Screenshots/01-login.png) | ![Register Page](Screenshots/02-register.png) |

### User Booking Flow & QR Entry Pass
| Upcoming Events Dashboard | My Bookings & Refunds | Venue Entry QR Pass |
| :---: | :---: | :---: |
| ![Events Dashboard](Screenshots/03-events-dashboard.png) | ![My Bookings](Screenshots/06-my-bookings.png) | ![QR Entry Pass](Screenshots/07-qr-entry-pass.png) |

### Admin Management & Localization
| Admin Dashboard | Create Event Modal | Dark Mode & i18n |
| :---: | :---: | :---: |
| ![Admin Dashboard](Screenshots/08-admin-dashboard.png) | ![Create Event Modal](Screenshots/09-admin-create-event.png) | ![Dark Mode & i18n](Screenshots/10-dark-mode-i18n.png) |

### Test Suite & CI/CD Pipeline
| Automated Test Report | GitHub Actions CI/CD |
| :---: | :---: |
| ![Test Report](Screenshots/11-test-report.png) | ![CI/CD Pipeline](Screenshots/12-cicd-pipeline.png) |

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
#### Seeded Demo Accounts
All three accounts below are provisioned locally via `npm --prefix backend run seed` (admin credentials are configurable in `backend/.env`):

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@example.com` | `AdminPassword123!` | Event CRUD, add seats, cancel & refund events (`403` on ticket booking) |
| **User (Alice)** | `alice@example.com` | `UserPassword123!` | Standard user (pre-seeded sample bookings & refund history on the live demo / via `seed:demo`; locally, book any event after creating one) |
| **User (Charlie)** | `charlie@example.com` | `UserPassword123!` | Standard user with an empty bookings state |

> **Note for Reviewers:** Admin accounts (`admin@example.com`) are intentionally **forbidden from booking tickets (`403 Forbidden`)** and do not see a **Book** button in the UI. To test ticket booking, QR entry passes, and booking cancellation, register a new standard user or sign in with one of the seeded standard user accounts above.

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
# Backend unit, integration, and PostgreSQL concurrency tests (64 tests)
npm --prefix backend test

# Backend TypeScript build
npm --prefix backend run build

# Frontend component & integration tests (27 tests)
npm --prefix frontend test

# Frontend TypeScript & Vite production build
npm --prefix frontend run build
```

> **Test Database Isolation:** Running backend tests requires `TEST_DATABASE_URL` to be set and strictly different from `DATABASE_URL`; otherwise the test harness throws an error before touching any database.

---

## Test Report

All **91 automated tests** (64 backend + 27 frontend) and both production builds:

### Backend (`npm --prefix backend run build` & `npm --prefix backend test`)
```text
 ✓ tests/integration/events.api.test.ts (20 tests)
 ✓ tests/integration/bookings.api.test.ts (14 tests)
 ✓ tests/integration/auth.api.test.ts (9 tests)
 ✓ tests/integration/bookings.concurrency.test.ts (1 test)
 ✓ tests/integration/health.test.ts (2 tests)
 ✓ tests/unit/auth.middleware.test.ts (7 tests)
 ✓ tests/unit/deployment.config.test.ts (9 tests)
 ✓ tests/unit/bookings.pricing.test.ts (2 tests)

 Test Files  8 passed (8)
      Tests  64 passed (64)
```

### Frontend (`npm --prefix frontend test` & `npm --prefix frontend run build`)
```text
 ✓ src/__tests__/api-client.test.ts (4 tests) 8ms
 ✓ src/__tests__/my-bookings.test.tsx (2 tests) 453ms
 ✓ src/__tests__/theme-and-language.test.tsx (5 tests) 1281ms
 ✓ src/__tests__/auth.test.tsx (5 tests) 2247ms
 ✓ src/__tests__/events-and-booking.test.tsx (11 tests) 3087ms

 Test Files  5 passed (5)
      Tests  27 passed (27)
   Start at  20:00:07
   Duration  7.19s
```
`tsc -b && vite build` — built `59` modules cleanly (`dist/assets/index-r5mErAAy.js`, `366.49 kB`).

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
| `POST` | `/api/events/:id/book` | User (non-admin) | Book tickets (`SELECT ... FOR UPDATE` row lock; `403` for admins) |
| `GET` | `/api/bookings/me` | Auth | View logged-in user's bookings, event status, and refund details |
| `POST` | `/api/bookings/:id/cancel` | Auth | Cancel own booking before event start and restore seats |

---

## My AI Usage

### AI Tools Used
- **Google Antigravity** (agentic coding assistant)

### How I Used Them
- **Requirements Review & Refinement:** Reviewed the initial project specification with Google Antigravity to identify edge cases (such as concurrent booking overselling, event deletion with existing bookings, read-only `seatsAvailable` on `PUT`, UTC/decimal precision, and cascading admin event cancellation with refunds) before writing any code.
- **Architecture & Database Planning:** Collaborated on the two-package repository layout (`backend/` + `frontend/`), PostgreSQL schema (`users`, `events`, `bookings`, `refunds`) with SQL migrations and Docker Compose dev/test isolation guardrails, and the Vitest + Supertest testing setup.
- **Strict Red–Green–Refactor TDD:** For each phase (Auth, Events, Bookings & Concurrency, Frontend SPA, QR Entry Pass, City Filter, Theme & i18n, Admin Booking Guard, and UI Polish), I used Google Antigravity to draft failing unit/integration tests first, verified the RED test output, reviewed endpoint rules and commit messages, and then implemented the minimal GREEN code and refactors to pass every test.
- **Frontend Implementation & Verification:** Used Google Antigravity to build and polish the React + Tailwind CSS pages and modals (with Rupee `₹` currency formatting, Dark/Light theme, English/Hindi/Spanish i18n, QR entry passes, and role-gated Admin controls), configure GitHub Actions CI, run automated test suites, and verify production builds.
- **Human Oversight:** I reviewed all requirements, schema decisions, endpoint rules, test suites, and commit messages at every checkpoint before approving implementation or pushing commits.

### Reflection
I used AI across almost every part of this project from setting up boilerplate and frontend UI to writing tests and deployment. Even with that speed, it still slipped up on basic UI issues, tricky edge cases, production errors and transaction errors where I had to step in, trace what was actually happening, and fix things myself.
Pairing AI with strict TDD made a big difference because it made trusting the generated changes much easier. Instead of just hoping a change didnt break something else, I had concrete tests to verify it before committing.