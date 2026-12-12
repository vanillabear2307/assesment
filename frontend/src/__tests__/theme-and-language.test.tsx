import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

function seedUserSession() {
  localStorage.setItem('auth_token', 'user-jwt');
  localStorage.setItem(
    'auth_user',
    JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' }),
  );
}

describe('Theme Toggle (Dark/Light) and Language Switcher', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [],
      }),
    );
  });

  it('toggles between light and dark theme and persists preference in localStorage', async () => {
    const user = userEvent.setup();
    seedUserSession();

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /upcoming events/i });
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    const themeToggle = screen.getByRole('button', { name: /toggle theme/i });
    await user.click(themeToggle);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('app_theme')).toBe('dark');

    await user.click(themeToggle);

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('app_theme')).toBe('light');
  });

  it('switches site language between English, Hindi, and Spanish and persists preference', async () => {
    const user = userEvent.setup();
    seedUserSession();

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();

    const langSelect = screen.getByLabelText(/language/i);
    await user.selectOptions(langSelect, 'hi');

    expect(screen.getByRole('heading', { name: /आगामी कार्यक्रम/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /मेरी बुकिंग/ })).toBeInTheDocument();
    expect(localStorage.getItem('app_language')).toBe('hi');

    await user.selectOptions(langSelect, 'es');

    expect(screen.getByRole('heading', { name: /próximos eventos/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /mis reservas/i })).toBeInTheDocument();
    expect(localStorage.getItem('app_language')).toBe('es');
  });

  it('updates city dropdown options and selected city badge when switching languages while keeping canonical search values', async () => {
    const user = userEvent.setup();
    seedUserSession();
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const fetchMock = vi
      .fn()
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
          {
            id: 'e-goa',
            eventCode: 'GOA-1',
            name: 'Goa Beach Fest',
            venue: 'Vagator Hilltop, Goa',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 900,
            seatsAvailable: 40,
            status: 'active',
          },
        ],
      })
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
          {
            id: 'e-goa',
            eventCode: 'GOA-1',
            name: 'Goa Beach Fest',
            venue: 'Vagator Hilltop, Goa',
            category: 'concert',
            eventDate: futureDate,
            ticketPrice: 900,
            seatsAvailable: 40,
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

    await screen.findByText('Delhi Rock Night');

    const citySelect = screen.getByLabelText(/filter by city/i);
    expect(within(citySelect).getByRole('option', { name: 'All Cities' })).toHaveValue('');
    expect(within(citySelect).getByRole('option', { name: 'Mumbai' })).toHaveValue('Mumbai');
    expect(within(citySelect).getByRole('option', { name: 'Delhi' })).toHaveValue('Delhi');

    // Switch to Hindi
    const langSelect = screen.getByLabelText(/language/i);
    await user.selectOptions(langSelect, 'hi');

    expect(within(citySelect).getByRole('option', { name: 'सभी शहर' })).toHaveValue('');
    expect(within(citySelect).getByRole('option', { name: 'मुंबई' })).toHaveValue('Mumbai');
    expect(within(citySelect).getByRole('option', { name: 'दिल्ली' })).toHaveValue('Delhi');
    // Custom extracted city falls back to raw name
    expect(within(citySelect).getByRole('option', { name: 'Goa' })).toHaveValue('Goa');

    // Selecting Mumbai in Hindi still searches backend with canonical 'Mumbai'
    await user.selectOptions(citySelect, 'Mumbai');
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('/api/events/search?venue=Mumbai'),
      expect.any(Object),
    );
    expect(screen.getByText('शहर: मुंबई')).toBeInTheDocument();

    // Switch to Spanish and verify dropdown + active city badge update
    await user.selectOptions(langSelect, 'es');

    expect(within(citySelect).getByRole('option', { name: 'Todas las ciudades' })).toHaveValue('');
    expect(within(citySelect).getByRole('option', { name: 'Bombay' })).toHaveValue('Mumbai');
    expect(within(citySelect).getByRole('option', { name: 'Nueva Delhi' })).toHaveValue('Delhi');
    expect(within(citySelect).getByRole('option', { name: 'Goa' })).toHaveValue('Goa');
    expect(screen.getByText('Ciudad: Bombay')).toBeInTheDocument();
  });

  it('translates hero pills (events shown, seats available), Free price label, and My Bookings summary pills into Hindi and Spanish', async () => {
    const user = userEvent.setup();
    seedUserSession();
    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/bookings/me') {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => [],
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [
            {
              id: 'e-free',
              eventCode: 'FREE-1',
              name: 'Open Meetup',
              venue: 'Tech Park, Bengaluru',
              category: 'conference',
              eventDate: futureDate,
              ticketPrice: 0,
              seatsAvailable: 25,
              status: 'active',
            },
          ],
        });
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('1 event shown')).toBeInTheDocument();
    expect(screen.getByText('25 seats available')).toBeInTheDocument();
    expect(screen.getByText('Free')).toBeInTheDocument();

    const langSelect = screen.getByLabelText(/language/i);
    await user.selectOptions(langSelect, 'hi');

    expect(screen.getByText(/1 कार्यक्रम दिखाया गया/)).toBeInTheDocument();
    expect(screen.getByText(/25 सीटें उपलब्ध/)).toBeInTheDocument();
    expect(screen.getByText('निःशुल्क')).toBeInTheDocument();

    await user.selectOptions(langSelect, 'es');

    expect(screen.getByText(/1 evento mostrado/)).toBeInTheDocument();
    expect(screen.getAllByText(/25 asientos disponibles/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Gratis')).toBeInTheDocument();

    // Navigate to My Bookings and verify summary pills in Spanish & Hindi
    await user.click(screen.getByRole('link', { name: /mis reservas/i }));
    expect(await screen.findByText('0 Total')).toBeInTheDocument();
    expect(screen.getByText('0 Confirmadas')).toBeInTheDocument();
    expect(screen.getByText('0 Canceladas')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/language/i), 'hi');
    expect(screen.getByText('0 कुल')).toBeInTheDocument();
    expect(screen.getByText('0 पुष्ट')).toBeInTheDocument();
    expect(screen.getByText('0 रद्द')).toBeInTheDocument();
  });

  it('translates category pills and formats card month chip using the active language locale', async () => {
    const user = userEvent.setup();
    seedUserSession();
    const marchEventIso = '2027-03-15T14:00:00.000Z';
    const marchDate = new Date(marchEventIso);
    const expectedHiMonth = marchDate.toLocaleString('hi-IN', { month: 'short' });
    const expectedEsMonth = marchDate.toLocaleString('es-ES', { month: 'short' });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'e-con',
            eventCode: 'CON-1',
            name: 'Indie Night',
            venue: 'Arena, Delhi',
            category: 'concert',
            eventDate: marchEventIso,
            ticketPrice: 500,
            seatsAvailable: 20,
            status: 'active',
          },
          {
            id: 'e-conf',
            eventCode: 'CONF-1',
            name: 'Dev Summit',
            venue: 'BIEC, Bengaluru',
            category: 'conference',
            eventDate: marchEventIso,
            ticketPrice: 1000,
            seatsAvailable: 30,
            status: 'active',
          },
          {
            id: 'e-spo',
            eventCode: 'SPO-1',
            name: 'City Derby',
            venue: 'Stadium, Mumbai',
            category: 'sports',
            eventDate: marchEventIso,
            ticketPrice: 800,
            seatsAvailable: 40,
            status: 'active',
          },
          {
            id: 'e-the',
            eventCode: 'THE-1',
            name: 'Classical Play',
            venue: 'Academy, Chennai',
            category: 'theatre',
            eventDate: marchEventIso,
            ticketPrice: 400,
            seatsAvailable: 15,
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

    const conCard = await screen.findByTestId('event-card-e-con');
    expect(within(conCard).getByText('concert')).toBeInTheDocument();
    expect(within(conCard).getByText(marchDate.toLocaleString('en-US', { month: 'short' }))).toBeInTheDocument();

    const langSelect = screen.getByLabelText(/language/i);
    await user.selectOptions(langSelect, 'hi');

    expect(within(conCard).getByText('कॉन्सर्ट')).toBeInTheDocument();
    expect(within(screen.getByTestId('event-card-e-conf')).getByText('सम्मेलन')).toBeInTheDocument();
    expect(within(screen.getByTestId('event-card-e-spo')).getByText('खेल')).toBeInTheDocument();
    expect(within(screen.getByTestId('event-card-e-the')).getByText('थिएटर')).toBeInTheDocument();
    expect(within(conCard).getByText(expectedHiMonth)).toBeInTheDocument();

    await user.selectOptions(langSelect, 'es');

    expect(within(conCard).getByText('concierto')).toBeInTheDocument();
    expect(within(screen.getByTestId('event-card-e-conf')).getByText('conferencia')).toBeInTheDocument();
    expect(within(screen.getByTestId('event-card-e-spo')).getByText('deportes')).toBeInTheDocument();
    expect(within(screen.getByTestId('event-card-e-the')).getByText('teatro')).toBeInTheDocument();
    expect(within(conCard).getByText(expectedEsMonth)).toBeInTheDocument();
  });
});
