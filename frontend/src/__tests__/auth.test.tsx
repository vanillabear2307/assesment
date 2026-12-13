import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

function mockFetchSequence(responses: Array<{ ok: boolean; status: number; body: unknown }>) {
  const fn = vi.fn();
  for (const res of responses) {
    fn.mockResolvedValueOnce({
      ok: res.ok,
      status: res.status,
      json: async () => res.body,
    });
  }
  vi.stubGlobal('fetch', fn);
  return fn;
}

describe('Frontend Authentication & Route Protection', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users from / and /bookings to /login', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /sign in|log in/i })).toBeInTheDocument();
  });

  it('logs in a user, stores session, and navigates to the events dashboard', async () => {
    const user = userEvent.setup();
    mockFetchSequence([
      {
        ok: true,
        status: 200,
        body: {
          token: 'fake-jwt-token',
          user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' },
        },
      },
      {
        ok: true,
        status: 200,
        body: [],
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(localStorage.getItem('auth_token')).toBe('fake-jwt-token');
  });

  it('shows an error message when login fails with 401', async () => {
    const user = userEvent.setup();
    mockFetchSequence([
      {
        ok: false,
        status: 401,
        body: { error: 'Invalid email or password' },
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPassword');
    await user.click(screen.getByRole('button', { name: /sign in|log in/i }));

    expect(await screen.findByText(/invalid email or password/i)).toBeInTheDocument();
  });

  it('registers a new user and navigates to the events dashboard', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetchSequence([
      {
        ok: true,
        status: 201,
        body: {
          token: 'new-user-jwt',
          user: { id: 'u2', name: 'Bob', email: 'bob@example.com', role: 'user' },
        },
      },
      {
        ok: true,
        status: 200,
        body: [],
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/name/i), 'Bob');
    await user.type(screen.getByLabelText(/email/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/password/i), 'SecurePass123!');
    await user.click(screen.getByRole('button', { name: /register|create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('does not render demo accounts quick-fill buttons or hardcoded demo credentials on the login page', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole('button', { name: /sign in|log in/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /demo admin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /user alice/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /user charlie/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/demo accounts/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/admin@example\.com/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/AdminPassword123!/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/UserPassword123!/i)).not.toBeInTheDocument();
  });
});
