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

    // Cancel the active booking (with confirmation)
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);

    // First click: user declines confirmation -> API must NOT be called
    await user.click(within(activeRow).getByRole('button', { name: /cancel booking/i }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalledWith(
      '/api/bookings/b-active/cancel',
      expect.anything(),
    );

    // Second click: user confirms -> API IS called
    await user.click(within(activeRow).getByRole('button', { name: /cancel booking/i }));
    expect(confirmSpy).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings/b-active/cancel',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('displays the unique booking ID on each booking card and opens a scannable Venue Entry QR Pass modal only for confirmed active bookings', async () => {
    seedUserSession();
    const user = userEvent.setup();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'b-active-uuid-1234',
            userId: 'u1',
            eventId: 'e1',
            tickets: 3,
            totalPrice: 150,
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
            id: 'b-cancelled-uuid-5678',
            userId: 'u1',
            eventId: 'e2',
            tickets: 1,
            totalPrice: 40,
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
              amount: 40,
              status: 'processed',
              reason: 'event_cancelled',
              createdAt: new Date().toISOString(),
            },
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>,
    );

    const activeRow = await screen.findByTestId('booking-card-b-active-uuid-1234');
    const cancelledRow = screen.getByTestId('booking-card-b-cancelled-uuid-5678');

    // Unique booking ID visible on both cards
    expect(within(activeRow).getByText(/b-active-uuid-1234/)).toBeInTheDocument();
    expect(within(cancelledRow).getByText(/b-cancelled-uuid-5678/)).toBeInTheDocument();

    // Entry Pass button only available for confirmed active booking
    const passBtn = within(activeRow).getByRole('button', { name: /view entry pass/i });
    expect(passBtn).toBeEnabled();
    expect(
      within(cancelledRow).queryByRole('button', { name: /view entry pass/i }),
    ).not.toBeInTheDocument();

    // Open Venue Entry Pass modal and verify QR SVG + booking details
    await user.click(passBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/venue entry pass/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/b-active-uuid-1234/)).toBeInTheDocument();
    expect(within(dialog).getByText(/LIVE-1/)).toBeInTheDocument();
    expect(within(dialog).getByText(/3 ticket/i)).toBeInTheDocument();

    const qrContainer = within(dialog).getByTestId('entry-pass-qr');
    expect(qrContainer.querySelector('svg')).not.toBeNull();
    expect(qrContainer.getAttribute('data-qr-value')).toContain('b-active-uuid-1234');

    // Close modal
    await user.click(within(dialog).getByRole('button', { name: /close/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
