import { afterEach, describe, expect, it, vi } from 'vitest';
import vercelConfig from '../../vercel.json';
import { api, resolveApiUrl } from '../api/client';

describe('Production API URL Resolution & Vercel SPA Config', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('returns relative path when no base URL is provided', () => {
    expect(resolveApiUrl('/api/events', '')).toBe('/api/events');
    expect(resolveApiUrl('/api/events', undefined)).toBe('/api/events');
  });

  it('prepends VITE_API_URL and normalizes trailing slashes', () => {
    expect(resolveApiUrl('/api/events', 'https://api.eventtix.app')).toBe(
      'https://api.eventtix.app/api/events',
    );
    expect(resolveApiUrl('/api/events', 'https://api.eventtix.app/')).toBe(
      'https://api.eventtix.app/api/events',
    );
  });

  it('uses VITE_API_URL env var in api client requests', async () => {
    vi.stubEnv('VITE_API_URL', 'https://api.eventtix.app/');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        token: 'jwt',
        user: { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await api.login({ email: 'alice@example.com', password: 'Password123!' });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.eventtix.app/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('includes vercel.json with SPA catch-all rewrite to /index.html', () => {
    expect(vercelConfig.rewrites).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          source: '/(.*)',
          destination: '/index.html',
        }),
      ]),
    );
  });
});
