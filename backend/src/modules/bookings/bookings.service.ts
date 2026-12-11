import { withTransaction } from '../../config/db.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';
import { findEventByIdForUpdate, incrementEventSeats } from '../events/events.repository.js';
import { calculateTotalPrice } from './bookings.pricing.js';
import {
  createBookingRow,
  decrementEventSeats,
  findBookingByIdForUpdate,
  findBookingsByUserId,
  markBookingCancelled,
  toBookingDto,
  type BookingDto,
  type UserBookingWithDetailsDto,
} from './bookings.repository.js';

export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number,
): Promise<BookingDto> {
  return withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, eventId);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (event.status === 'cancelled') {
      throw new ConflictError('Cannot book a cancelled event');
    }
    if (event.event_date.getTime() <= Date.now()) {
      throw new ConflictError('Cannot book an event that has already started');
    }
    if (tickets > event.seats_available) {
      throw new ConflictError('Not enough seats available');
    }

    const totalPrice = calculateTotalPrice(Number(event.ticket_price), tickets);
    await decrementEventSeats(client, eventId, tickets);
    const created = await createBookingRow(client, {
      userId,
      eventId,
      tickets,
      totalPrice,
    });

    return toBookingDto(created);
  });
}

export async function listUserBookings(userId: string): Promise<UserBookingWithDetailsDto[]> {
  return findBookingsByUserId(userId);
}

export async function cancelBooking(userId: string, bookingId: string): Promise<BookingDto> {
  return withTransaction(async (client) => {
    const booking = await findBookingByIdForUpdate(client, bookingId);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }
    if (booking.user_id !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }
    if (booking.status === 'cancelled') {
      throw new ConflictError('Booking is already cancelled');
    }

    const event = await findEventByIdForUpdate(client, booking.event_id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (event.event_date.getTime() <= Date.now()) {
      throw new ConflictError('Cannot cancel a booking after the event has started');
    }

    const cancelled = await markBookingCancelled(client, bookingId);
    await incrementEventSeats(client, booking.event_id, booking.tickets);

    return toBookingDto(cancelled);
  });
}
