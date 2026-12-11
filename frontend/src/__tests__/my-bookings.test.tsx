import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

function seedUserSession() {
  localStorage.setItem('auth_token', 'user-jwt');
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' }),
  );
}

describe('My Bookings Page & Cancellation / Refund Display', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('displays booking statuses, event cancellation + refund info, and enables Cancel only for active confirmed bookings', async () => {
    seedUserSession();
    const user = userEvent.setup();

    const fetchMock = vi
      .fn()
      // Initial GET /api/bookings/me
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'b-active',
            userId: 'u1',
            eventId: 'e1',
            tickets: 2,
            totalPrice: 100,
            bookedAt: new Date().toISOString(),
            status: 'confirmed',
            event: {
              id: 'e1',
              eventCode: 'LIVE-1',
              name: 'Live Concert',
              venue: 'Main Arena',
              category: 'concert',
              eventDate: futureDate,
              ticketPrice: 50,
              status: 'active',
            },
            refund: null,
          },
          {
            id: 'b-refunded',
            userId: 'u1',
            eventId: 'e2',
            tickets: 2,
            totalPrice: 80,
            bookedAt: new Date().toISOString(),
            status: 'cancelled',
            event: {
              id: 'e2',
              eventCode: 'CAN-1',
              name: 'Cancelled Festival',
              venue: 'Park Stage',
              category: 'concert',
              eventDate: futureDate,
              ticketPrice: 40,
              status: 'cancelled',
            },
            refund: {
              id: 'r1',
              amount: 80,
              status: 'processed',
              reason: 'event_cancelled',
              createdAt: new Date().toISOString(),
            },
          },
        ],
      })
      // POST /api/bookings/b-active/cancel
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 'b-active', status: 'cancelled' }),
      })
      // Refresh GET /api/bookings/me
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'b-active',
            userId: 'u1',
            eventId: 'e1',
            tickets: 2,
            totalPrice: 100,
            bookedAt: new Date().toISOString(),
            status: 'cancelled',
            event: {
              id: 'e1',
              eventCode: 'LIVE-1',
              name: 'Live Concert',
              venue: 'Main Arena',
              category: 'concert',
              eventDate: futureDate,
              ticketPrice: 50,
              status: 'active',
            },
            refund: null,
          },
        ],
      });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>,
    );

    const activeRow = await screen.findByTestId('booking-card-b-active');
    const refundedRow = screen.getByTestId('booking-card-b-refunded');

    expect(within(activeRow).getByText('Live Concert')).toBeInTheDocument();
    expect(within(activeRow).getByRole('button', { name: /cancel booking/i })).toBeEnabled();

    expect(within(refundedRow).getByText('Cancelled Festival')).toBeInTheDocument();
    expect(within(refundedRow).getByText(/event cancelled/i)).toBeInTheDocument();
    expect(within(refundedRow).getByText(/refund processed.*₹80\.00/i)).toBeInTheDocument();
    expect(within(refundedRow).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    // Cancel the active booking
    await user.click(within(activeRow).getByRole('button', { name: /cancel booking/i }));

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings/b-active/cancel',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
