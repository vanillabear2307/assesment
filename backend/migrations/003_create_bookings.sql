CREATE TYPE booking_status AS ENUM ('confirmed', 'cancelled');

CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets INTEGER NOT NULL CHECK (tickets >= 1),
  total_price NUMERIC(12, 2) NOT NULL CHECK (total_price >= 0),
  booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status booking_status NOT NULL DEFAULT 'confirmed'
);

CREATE INDEX idx_bookings_user_id ON bookings (user_id, booked_at DESC);
CREATE INDEX idx_bookings_event_id_status ON bookings (event_id, status);
