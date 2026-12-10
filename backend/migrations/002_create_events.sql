CREATE TYPE event_status AS ENUM ('active', 'cancelled');

CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  venue VARCHAR(200) NOT NULL,
  category VARCHAR(100) NOT NULL,
  event_date TIMESTAMPTZ NOT NULL,
  ticket_price NUMERIC(10, 2) NOT NULL CHECK (ticket_price >= 0),
  seats_available INTEGER NOT NULL CHECK (seats_available >= 0),
  status event_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_events_status_event_date ON events (status, event_date);
CREATE INDEX idx_events_category ON events (LOWER(category));
CREATE INDEX idx_events_ticket_price ON events (ticket_price);
