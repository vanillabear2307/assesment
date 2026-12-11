import { render, screen } from '@testing-library/react';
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
});
