import type {
  AuthResponse,
  CreateEventPayload,
  EventItem,
  SearchEventParams,
  UpdateEventPayload,
  UserBooking,
} from '../types';

export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

function getAuthToken(): string | null {
  return localStorage.getItem('auth_token');
}

export function resolveApiUrl(
  path: string,
  baseUrl: string | undefined = import.meta.env.VITE_API_URL,
): string {
  const trimmed = baseUrl?.trim();
  if (!trimmed) {
    return path;
  }
  const normalizedBase = trimmed.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  requiresAuth = true,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };

  if (requiresAuth) {
    const token = getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(resolveApiUrl(url), {
    ...options,
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    details?: Array<{ path?: string; message?: string }>;
  };

  if (!response.ok) {
    if (response.status === 401 && requiresAuth && onUnauthorized) {
      onUnauthorized();
    }
    const detailMessage = data.details?.[0]?.message;
    const message =
      detailMessage && data.error === 'Validation failed'
        ? detailMessage
        : (data.error ?? 'Request failed');
    throw new ApiError(response.status, message);
  }

  return data as T;
}

export function formatRupees(amount: number): string {
  return `₹${amount.toFixed(2)}`;
}

export const api = {
  register(payload: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
    );
  },

  login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      false,
    );
  },

  listEvents(): Promise<EventItem[]> {
    return requestJson<EventItem[]>('/api/events', { method: 'GET' });
  },

  searchEvents(params: SearchEventParams): Promise<EventItem[]> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value.trim() !== '') {
        query.set(key, value.trim());
      }
    }
    const qs = query.toString();
    const url = qs ? `/api/events/search?${qs}` : '/api/events';
    return requestJson<EventItem[]>(url, { method: 'GET' });
  },

  createEvent(payload: CreateEventPayload): Promise<EventItem> {
    return requestJson<EventItem>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateEvent(id: string, payload: UpdateEventPayload): Promise<EventItem> {
    return requestJson<EventItem>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  addSeats(id: string, seats: number): Promise<EventItem> {
    return requestJson<EventItem>(`/api/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
  },

  cancelEvent(
    id: string,
  ): Promise<{ event: EventItem; cancelledBookingsCount: number; totalRefundedAmount: number }> {
    return requestJson(`/api/events/${id}/cancel`, { method: 'POST' });
  },

  deleteEvent(id: string): Promise<{ message: string }> {
    return requestJson(`/api/events/${id}`, { method: 'DELETE' });
  },

  bookEvent(id: string, tickets: number): Promise<unknown> {
    return requestJson(`/api/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },

  getMyBookings(): Promise<UserBooking[]> {
    return requestJson<UserBooking[]>('/api/bookings/me', { method: 'GET' });
  },

  cancelBooking(id: string): Promise<unknown> {
    return requestJson(`/api/bookings/${id}/cancel`, { method: 'POST' });
  },
};
