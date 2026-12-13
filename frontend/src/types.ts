export type UserRole = 'user' | 'admin';
export type EventStatus = 'active' | 'cancelled';
export type BookingStatus = 'confirmed' | 'cancelled';
export type RefundStatus = 'pending' | 'processed';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  seatsAvailable: number;
  status: EventStatus;
}

export interface RefundInfo {
  id: string;
  amount: number;
  status: RefundStatus;
  reason: string;
  createdAt: string;
}

export interface UserBooking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  event: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: number;
    status: EventStatus;
  };
  refund: RefundInfo | null;
}

export interface SearchEventParams {
  name?: string;
  venue?: string;
  city?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventPayload {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  eventDate?: string;
  ticketPrice?: number;
}
