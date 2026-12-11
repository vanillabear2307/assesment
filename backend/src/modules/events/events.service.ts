import { withTransaction } from '../../config/db.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../errors/app-error.js';
import {
  cancelConfirmedBookingsForEvent,
  countEventBookings,
  createEventRow,
  deleteEventRow,
  findEventById,
  findEventByIdForUpdate,
  findUpcomingActiveEvents,
  incrementEventSeats,
  insertRefundRecord,
  markEventCancelled,
  searchUpcomingActiveEvents,
  toEventDto,
  updateEventRow,
  type EventDto,
} from './events.repository.js';
import type { CreateEventInput, SearchEventsQuery, UpdateEventInput } from './events.schema.js';

function isPgErrorCode(err: unknown, code: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: string }).code === code
  );
}

export async function createEvent(input: CreateEventInput): Promise<EventDto> {
  const eventDateMs = Date.parse(input.eventDate);
  if (eventDateMs <= Date.now()) {
    throw new BadRequestError('Event date must be in the future');
  }

  try {
    const created = await createEventRow(input);
    return toEventDto(created);
  } catch (err: unknown) {
    if (isPgErrorCode(err, '23505')) {
      throw new ConflictError('An event with this event code already exists');
    }
    throw err;
  }
}

export async function listUpcomingEvents(): Promise<EventDto[]> {
  const rows = await findUpcomingActiveEvents();
  return rows.map(toEventDto);
}

export async function searchEvents(filters: SearchEventsQuery): Promise<EventDto[]> {
  const rows = await searchUpcomingActiveEvents(filters);
  return rows.map(toEventDto);
}

export async function getEventById(id: string): Promise<EventDto> {
  const row = await findEventById(id);
  if (!row) {
    throw new NotFoundError('Event not found');
  }
  return toEventDto(row);
}

export async function updateEvent(id: string, input: UpdateEventInput): Promise<EventDto> {
  const existing = await findEventById(id);
  if (!existing) {
    throw new NotFoundError('Event not found');
  }
  if (existing.status === 'cancelled') {
    throw new ConflictError('Cannot update a cancelled event');
  }
  if (input.eventDate !== undefined && Date.parse(input.eventDate) <= Date.now()) {
    throw new BadRequestError('Event date must be in the future');
  }

  try {
    const updated = await updateEventRow(id, input);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return toEventDto(updated);
  } catch (err: unknown) {
    if (isPgErrorCode(err, '23505')) {
      throw new ConflictError('An event with this event code already exists');
    }
    throw err;
  }
}

export async function addSeatsToEvent(id: string, seats: number): Promise<EventDto> {
  return withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (event.status === 'cancelled') {
      throw new ConflictError('Cannot add seats to a cancelled event');
    }
    if (event.event_date.getTime() <= Date.now()) {
      throw new ConflictError('Cannot add seats to an event that has already started');
    }

    const updated = await incrementEventSeats(client, id, seats);
    return toEventDto(updated);
  });
}

export interface CancelEventResult {
  event: EventDto;
  cancelledBookingsCount: number;
  totalRefundedAmount: number;
}

export async function cancelEvent(id: string): Promise<CancelEventResult> {
  return withTransaction(async (client) => {
    const event = await findEventByIdForUpdate(client, id);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (event.status === 'cancelled') {
      throw new ConflictError('Event is already cancelled');
    }
    if (event.event_date.getTime() <= Date.now()) {
      throw new ConflictError('Cannot cancel an event that has already started');
    }

    const cancelledEvent = await markEventCancelled(client, id);
    const cancelledBookings = await cancelConfirmedBookingsForEvent(client, id);

    let totalRefundedCents = 0;
    for (const booking of cancelledBookings) {
      await insertRefundRecord(client, {
        bookingId: booking.id,
        userId: booking.user_id,
        amount: booking.total_price,
        reason: 'event_cancelled',
      });
      totalRefundedCents += Math.round(Number(booking.total_price) * 100);
    }

    return {
      event: toEventDto(cancelledEvent),
      cancelledBookingsCount: cancelledBookings.length,
      totalRefundedAmount: totalRefundedCents / 100,
    };
  });
}

export async function deleteEvent(id: string): Promise<void> {
  const existing = await findEventById(id);
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  const bookingCount = await countEventBookings(id);
  if (bookingCount > 0) {
    throw new ConflictError('Cannot delete an event that has existing bookings');
  }

  try {
    const deleted = await deleteEventRow(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  } catch (err: unknown) {
    if (isPgErrorCode(err, '23503')) {
      throw new ConflictError('Cannot delete an event that has existing bookings');
    }
    throw err;
  }
}
