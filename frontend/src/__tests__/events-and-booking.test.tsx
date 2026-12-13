import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

function seedSession(role: 'user' | 'admin' = 'user') {
  localStorage.setItem('auth_token', `${role}-jwt`);
  localStorage.setItem(
    'auth_user',
    JSON.stringify({
      id: `${role}-1`,
      name: role === 'admin' ? 'Admin User' : 'Regular User',
      email: `${role}@example.com`,
      role,
    }),
  );
}

describe('Events Dashboard, Search, Booking Preview, and Role-Based Admin UI', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('lists events, disables Book when sold out or started, and hides admin controls for regular users', async () => {
    seedSession('user');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e1',
            eventCode: 'CON-1',
            name: 'Rock Night',
            venue: 'City Arena',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 40,
            seatsAvailable: 10,
            status: 'active',
          },
          {
            id: 'e2',
            eventCode: 'SOLDOUT-1',
            name: 'Sold Out Gala',
            venue: 'Grand Hall',
            category: 'theatre',
            eventDate: futureDate,
            ticketPrice: 80,
            seatsAvailable: 0,
            status: 'active',
          },
          {
            id: 'e3',
            eventCode: 'PAST-1',
            name: 'Past Match',
            venue: 'Stadium',
            category: 'sports',
            eventDate: pastDate,
            ticketPrice: 25,
            seatsAvailable: 50,
            status: 'active',
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Gala')).toBeInTheDocument();
    expect(screen.getByText('Past Match')).toBeInTheDocument();

    const rockCard = screen.getByTestId('event-card-e1');
    const soldOutCard = screen.getByTestId('event-card-e2');
    const pastCard = screen.getByTestId('event-card-e3');

    expect(within(rockCard).getByRole('button', { name: /book/i })).toBeEnabled();
    expect(within(soldOutCard).getByRole('button', { name: /book|sold out/i })).toBeDisabled();
    expect(within(pastCard).getByRole('button', { name: /book|started/i })).toBeDisabled();

    // Admin controls must be hidden for regular users
    expect(screen.queryByRole('button', { name: /create event/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add seats/i })).not.toBeInTheDocument();
  });

  it('previews total price in the booking modal, books tickets, and refreshes seats', async () => {
    const user = userEvent.setup();
    seedSession('user');

    const fetchMock = vi
      .fn()
      // Initial GET /api/events
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e1',
            eventCode: 'CON-1',
            name: 'Rock Night',
            venue: 'City Arena',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 40,
            seatsAvailable: 10,
            status: 'active',
          },
        ],
      })
      // POST /api/events/e1/book
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          id: 'b1',
          userId: 'user-1',
          eventId: 'e1',
          tickets: 3,
          totalPrice: 120,
          status: 'confirmed',
          bookedAt: new Date().toISOString(),
        }),
      })
      // Refresh GET /api/events
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e1',
            eventCode: 'CON-1',
            name: 'Rock Night',
            venue: 'City Arena',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 40,
            seatsAvailable: 7,
            status: 'active',
          },
        ],
      });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    const rockCard = await screen.findByTestId('event-card-e1');
    await user.click(within(rockCard).getByRole('button', { name: /book/i }));

    const qtyInput = await screen.findByLabelText(/tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(screen.getByText(/₹120\.00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByText(/7 seats left/i)).toBeInTheDocument();
  });

  it('calls GET /api/events/search with query parameters when searching', async () => {
    const user = userEvent.setup();
    seedSession('user');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /upcoming events/i });

    await user.type(screen.getByPlaceholderText(/search by name/i), 'Jazz');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/api/events/search?name=Jazz'),
      expect.any(Object),
    );
  });

  it('shows admin controls (Create Event, Add Seats, Cancel Event, Delete) for admin users', async () => {
    seedSession('admin');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e1',
            eventCode: 'CON-1',
            name: 'Rock Night',
            venue: 'City Arena',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 40,
            seatsAvailable: 10,
            status: 'active',
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('button', { name: /create event/i })).toBeInTheDocument();
    const card = screen.getByTestId('event-card-e1');
    expect(within(card).getByRole('button', { name: /edit/i })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /add seats/i })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /cancel event/i })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /delete/i })).toBeInTheDocument();
  });

  it('does not show a Book ticket button on event cards when logged in as an admin', async () => {
    seedSession('admin');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e1',
            eventCode: 'CON-1',
            name: 'Rock Night',
            venue: 'City Arena, Mumbai',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 40,
            seatsAvailable: 10,
            status: 'active',
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    const card = await screen.findByTestId('event-card-e1');
    expect(within(card).queryByRole('button', { name: /book/i })).not.toBeInTheDocument();
    expect(within(card).getByRole('button', { name: /edit/i })).toBeInTheDocument();
  });

  it('filters events by selecting a city from the city dropdown', async () => {
    const user = userEvent.setup();
    seedSession('user');

    const fetchMock = vi
      .fn()
      // Initial GET /api/events with multiple cities in venues
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e-del',
            eventCode: 'DEL-1',
            name: 'Delhi Rock Night',
            venue: 'Jawaharlal Nehru Stadium, Delhi',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 750,
            seatsAvailable: 50,
            status: 'active',
          },
          {
            id: 'e-mum',
            eventCode: 'MUM-1',
            name: 'Mumbai Jazz Evening',
            venue: 'NCPA Theatre, Mumbai',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 500,
            seatsAvailable: 30,
            status: 'active',
          },
        ],
      })
      // GET /api/events/search?venue=Mumbai
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e-mum',
            eventCode: 'MUM-1',
            name: 'Mumbai Jazz Evening',
            venue: 'NCPA Theatre, Mumbai',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 500,
            seatsAvailable: 30,
            status: 'active',
          },
        ],
      });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Delhi Rock Night')).toBeInTheDocument();
    expect(screen.getByText('Mumbai Jazz Evening')).toBeInTheDocument();

    const citySelect = screen.getByLabelText(/city/i);
    await user.selectOptions(citySelect, 'Mumbai');

    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/api/events/search?venue=Mumbai'),
      expect.any(Object),
    );
    expect(await screen.findByText('Mumbai Jazz Evening')).toBeInTheDocument();
    expect(screen.queryByText('Delhi Rock Night')).not.toBeInTheDocument();
  });

  it('asks for window.confirm before admin cancels or deletes an event', async () => {
    const user = userEvent.setup();
    seedSession('admin');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        {
          id: 'e1',
          eventCode: 'CON-1',
          name: 'Rock Night',
          venue: 'City Arena, Mumbai',
          category: 'concert',
          eventDate: futureDate,
          ticketPrice: 40,
          seatsAvailable: 10,
          status: 'active',
        },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    const confirmSpy = vi
      .spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
      .mockReturnValueOnce(true);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    const card = await screen.findByTestId('event-card-e1');

    // Declining Cancel Event or Delete does not call API
    await user.click(within(card).getByRole('button', { name: /cancel event/i }));
    await user.click(within(card).getByRole('button', { name: /delete/i }));
    expect(confirmSpy).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(1); // Only initial GET /api/events

    // Confirming Cancel Event and Delete calls the endpoints
    await user.click(within(card).getByRole('button', { name: /cancel event/i }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/e1/cancel',
      expect.objectContaining({ method: 'POST' }),
    );

    await user.click(within(card).getByRole('button', { name: /delete/i }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/e1',
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('renders custom-styled city select with appearance-none, high-contrast event code pill, and price inputs in the second filter row', async () => {
    seedSession('user');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e1',
            eventCode: 'CON-1',
            name: 'Rock Night',
            venue: 'City Arena, Mumbai',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 40,
            seatsAvailable: 10,
            status: 'active',
          },
        ],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    const card = await screen.findByTestId('event-card-e1');
    const codeBadge = within(card).getByText('CON-1');
    expect(codeBadge.className).toContain('bg-slate-950/35');
    expect(codeBadge.className).toContain('text-white');

    const citySelect = screen.getByLabelText(/filter by city/i);
    expect(citySelect.className).toContain('appearance-none');
    expect(screen.getByTestId('city-select-chevron')).toBeInTheDocument();

    const secondaryFilterRow = screen.getByTestId('secondary-filter-row');
    expect(within(secondaryFilterRow).getByPlaceholderText(/min/i)).toBeInTheDocument();
    expect(within(secondaryFilterRow).getByPlaceholderText(/max/i)).toBeInTheDocument();
  });

  it('displays server 400 validation error when searching with an invalid price or date range', async () => {
    const user = userEvent.setup();
    seedSession('user');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [] })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ error: 'minPrice cannot be greater than maxPrice' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /upcoming events/i });

    await user.type(screen.getByPlaceholderText(/min/i), '500');
    await user.type(screen.getByPlaceholderText(/max/i), '100');
    await user.click(screen.getByRole('button', { name: /search/i }));

    expect(
      await screen.findByText(/minPrice cannot be greater than maxPrice/i),
    ).toBeInTheDocument();
  });

  it('preserves typed venue filter when selecting a city from the dropdown', async () => {
    const user = userEvent.setup();
    seedSession('user');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e1',
            eventCode: 'MUM-1',
            name: 'Rock Night',
            venue: 'City Arena, Mumbai',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 40,
            seatsAvailable: 10,
            status: 'active',
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [],
      });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByText('Rock Night');

    const venueInput = screen.getByPlaceholderText(/venue/i);
    await user.type(venueInput, 'Arena');

    const citySelect = screen.getByLabelText(/filter by city/i);
    await user.selectOptions(citySelect, 'Mumbai');

    expect(venueInput).toHaveValue('Arena');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/api\/events\/search\?.*venue=Arena.*city=Mumbai|\/api\/events\/search\?.*city=Mumbai.*venue=Arena/),
      expect.any(Object),
    );
  });

  it('updates city dropdown options when an admin creates an event in a new city while a filter is active', async () => {
    const user = userEvent.setup();
    seedSession('admin');

    const delhiEvent = {
      id: 'e-del',
      eventCode: 'DEL-1',
      name: 'Delhi Rock Night',
      venue: 'JN Stadium, Delhi',
      category: 'concert',
      eventDate: futureDate,
      ticketPrice: 500,
      seatsAvailable: 20,
      status: 'active',
    };
    const jaipurEvent = {
      id: 'e-jai',
      eventCode: 'JAI-1',
      name: 'Jaipur Folk Fest',
      venue: 'Pink City Hall, Jaipur',
      category: 'concert',
      eventDate: futureDate,
      ticketPrice: 300,
      seatsAvailable: 40,
      status: 'active',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [delhiEvent] })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [delhiEvent] })
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => jaipurEvent })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => [delhiEvent] });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByText('Delhi Rock Night');

    const citySelect = screen.getByLabelText(/filter by city/i);
    await user.selectOptions(citySelect, 'Delhi');

    await user.click(screen.getByRole('button', { name: /create event/i }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(/event code/i), 'JAI-1');
    await user.type(within(dialog).getByLabelText(/event name/i), 'Jaipur Folk Fest');
    await user.type(within(dialog).getByLabelText(/venue/i), 'Pink City Hall, Jaipur');
    const dateInput = within(dialog).getByLabelText(/date/i);
    await user.type(dateInput, '2027-06-15T18:30');
    await user.click(within(dialog).getByRole('button', { name: /create event/i }));

    expect(
      await within(citySelect).findByRole('option', { name: 'Jaipur' }),
    ).toBeInTheDocument();
  });
});
