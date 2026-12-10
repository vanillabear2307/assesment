# Event Ticket Booking System — Project Requirements

Design, build, and test a full-stack **Event Ticket Booking System** following strict Test-Driven Development (TDD).

---

## 1. Backend (RESTful API)

### Tech Stack & Infrastructure
- **Technology:** Node.js / TypeScript (Express or NestJS).
- **Database:** PostgreSQL (an in-memory database is not sufficient).
  - Store all timestamps in UTC (`TIMESTAMPTZ`) and exchange dates as ISO-8601 strings.
  - Store monetary values using exact decimal types (`NUMERIC`/`DECIMAL`), not floating-point numbers.
  - Include database migrations and a seed script (at minimum, to provision an initial Admin account).
- **Authentication & Authorization:**
  - Users must be able to register and log in using token-based authentication (JWT).
  - `POST /api/auth/register` must always assign the standard `user` role and never allow self-assigning `admin`.
  - Admin accounts are provisioned via database seeding or server configuration.

### Data Model Summary
- **`users`**: `id`, `name`, `email` (unique), `password_hash`, `role` (`user` | `admin`), `created_at`
- **`events`**: `id`, `event_code` (unique), `name`, `venue`, `category` (e.g., `concert`, `conference`, `sports`, `theatre`), `event_date` (`TIMESTAMPTZ`), `ticket_price` (`NUMERIC`), `seats_available` (`INTEGER`), `status` (`active` | `cancelled`)
- **`bookings`**: `id`, `user_id` (FK → `users`), `event_id` (FK → `events`), `tickets` (`INTEGER`), `total_price` (`NUMERIC`), `booked_at` (`TIMESTAMPTZ`), `status` (`confirmed` | `cancelled`)
- **`refunds`**: `id`, `booking_id` (unique FK → `bookings`), `user_id` (FK → `users`), `amount` (`NUMERIC`), `status` (`pending` | `processed`), `reason` (`TEXT`), `created_at` (`TIMESTAMPTZ`)

### API Endpoints

#### Auth (Public)
- `POST /api/auth/register` — Register a new standard user.
- `POST /api/auth/login` — Authenticate and return a JWT.

#### Events (Protected — Authenticated Users)
- `GET /api/events` — List all `active` upcoming events (sorted by `event_date` ascending).
- `GET /api/events/search` — Search and filter `active` upcoming events using optional query parameters:
  - `name`, `venue`, `category` (case-insensitive partial match for text)
  - `startDate`, `endDate` (ISO-8601 date/time range)
  - `minPrice`, `maxPrice` (numeric price range)
  - Multiple filters combine with `AND`.
- `GET /api/events/:id` — Retrieve details and current seat availability for a single event.

#### Events (Protected — Admin Only)
- `POST /api/events` — Create a new event.
- `PUT /api/events/:id` — Update an event's details. `seats_available` is read-only here and must be updated via `add-seats`.
- `DELETE /api/events/:id` — Delete an event. Must be rejected with `409 Conflict` if the event has any active (`confirmed`) bookings.
- `POST /api/events/:id/add-seats` — Add seats to an event, e.g. `{ "seats": 50 }`.
- `POST /api/events/:id/cancel` — Mark an event as `cancelled`. Atomically cancels all `confirmed` bookings for that event and triggers a refund record for each affected booking.

#### Bookings (Protected — Authenticated Users)
- `POST /api/events/:id/book` — Book tickets for an event, e.g. `{ "tickets": 2 }`, decrementing `seats_available` by that amount.
- `GET /api/bookings/me` — View the logged-in user's bookings (including event status and any refund details).
- `POST /api/bookings/:id/cancel` — Cancel a booking (only the user who made it).

### Error Handling & Status Codes
Return a consistent JSON error structure (e.g. `{ "error": "Human-readable message", "details": [...] }`) with standard HTTP status codes:
- `400 Bad Request` — Invalid input or failed validation.
- `401 Unauthorized` — Missing, invalid, or expired JWT.
- `403 Forbidden` — Insufficient permissions (non-admin accessing admin route, or cancelling another user's booking).
- `404 Not Found` — Event or booking does not exist.
- `409 Conflict` — Duplicate `event_code`, insufficient seats, booking already cancelled, or deleting an event with confirmed bookings.

---

## 2. Frontend (SPA)

### Tech Stack
- HTML5, CSS3, Tailwind CSS, and React.

### Functionality & UX
- **Authentication:** User registration and login forms. Unauthenticated users and sessions with expired/invalid tokens must be redirected to the login page before accessing events or bookings.
- **Event Discovery (Authenticated):**
  - Dashboard/homepage displaying all upcoming events for logged-in users.
  - Search and filter controls matching the backend search parameters.
- **Ticket Booking:**
  - A **Book** button on each event allowing the user to select the number of tickets and preview the calculated total price before confirming.
  - Disable the **Book** button if the event is sold out or has already started.
  - Refresh available seat counts immediately after booking.
- **My Bookings (Authenticated):**
  - Page listing the logged-in user's bookings, including ticket count, total price, booking date, booking status (`confirmed` / `cancelled`), event status (`active` / `cancelled`), and refund status/amount if the event was cancelled by an admin.
  - A **Cancel** button enabled only for `confirmed` bookings whose event is `active` and has not yet started.
- **Admin Management (Admin Only):**
  - Forms/UI to create, update, cancel, and delete events, and to add seats.
  - Admin controls must be hidden for non-admin users (in addition to backend authorization).
- **Feedback States:** Display clear loading, empty, and error states across all views and forms.

---

## 3. Business Rules & Development Guidelines

- **Unique Event Code:** No two events may share an `event_code`. Creating or updating an event with a duplicate code must be rejected with `409 Conflict`.
- **Event Validation:**
  - `ticket_price` must be `>= 0` and initial `seats_available` must be an integer `>= 0`.
  - Newly created events must have an `event_date` in the future.
  - `POST /api/events/:id/add-seats` requires a whole number `>= 1` and cannot add seats to an event that has already started.
  - Updating an event's `ticket_price` must not alter `total_price` on existing bookings.
- **Ticket Count:** The requested number of tickets must be a whole number `>= 1` and must not exceed `seats_available`. Invalid requests must be rejected with a clear error, and `seats_available` must remain unchanged.
- **Concurrency & Overselling Prevention:** Booking and cancellation seat updates must execute inside a **PostgreSQL database transaction with row-level locking** (`SELECT ... FOR UPDATE` on the target event row) so concurrent requests cannot oversell tickets or corrupt seat counts.
- **No Past or Cancelled Events:** An event whose `event_date` (UTC) has already passed or whose `status` is `cancelled` cannot be booked or have seats added.
- **Event Cancellation & Refunds (Admin):** When an admin cancels an `active` event (before it starts), the system must atomically (inside a PostgreSQL transaction with row-level locking) mark the event as `cancelled`, update all `confirmed` bookings for that event to `cancelled`, and create a refund record (`amount = booking.total_price`, `reason = 'event_cancelled'`) for every affected booking. Cancelling an already-cancelled event must be rejected with `409 Conflict`.
- **Booking Record:** Every successful booking must store the user, the event, the number of tickets, `total_price` (`ticket_price` at the time of booking × number of tickets), `booked_at`, and `status` (`confirmed` or `cancelled`).
- **Cancellation:** Only the user who created a booking may cancel it, and only before the event starts. Cancelling marks the booking as `cancelled` and returns its tickets to `seats_available` inside a transaction. A booking cannot be cancelled twice (`409 Conflict`).
- **Event Deletion Protection:** An event with one or more `confirmed` bookings cannot be deleted (`409 Conflict`).

---

## 4. Testing & TDD Requirements

- Follow a strict **Red–Green–Refactor** TDD workflow when implementing features and business rules.
- **Backend Tests:**
  - Unit tests for validation, pricing, and domain logic.
  - Integration tests running against a real PostgreSQL test database covering all API endpoints, authorization rules, error status codes, and concurrent booking behavior (verifying row-level locking prevents overselling).
- **Frontend Tests:**
  - Component and integration tests (e.g., Vitest + React Testing Library) covering event listing/filtering, booking price preview & disabled states, cancellation visibility, and role-based admin UI.

---

## 5. AI Usage Policy

- **AI Co-authorship:** For every commit where you used an AI tool (for generating boilerplate, writing tests, debugging, etc.), add the AI as a co-author.
  - At the end of your commit message, leave one blank line followed by the `Co-authored-by` trailer:

```bash
git commit -m "feat: Implement user registration endpoint

Used Google Antigravity to generate the initial boilerplate for the
controller and service, then manually added validation logic.


Co-authored-by: Google Antigravity <antigravity@users.noreply.github.com>"
```

- **README Documentation:** `README.md` must include a detailed section titled **My AI Usage** describing:
  - Which AI tools you used (e.g., GitHub Copilot, ChatGPT, Gemini, etc.).
  - How you used them (e.g., *"I used Gemini to brainstorm API endpoint structures,"* or *"I asked Copilot to generate unit tests for my service layer"*).
check git status to see if .env and node modules are ignored and commit to main with message