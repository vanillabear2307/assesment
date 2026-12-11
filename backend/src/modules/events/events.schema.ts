import { z } from 'zod';

const isoDateString = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Invalid ISO date string' });

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID'),
});

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1, 'Event code is required').max(64),
  name: z.string().trim().min(1, 'Event name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  eventDate: isoDateString,
  ticketPrice: z.number().min(0, 'Ticket price must be >= 0'),
  seatsAvailable: z.number().int('Seats available must be an integer').min(0, 'Seats available must be >= 0'),
});

export const updateEventSchema = z
  .object({
    eventCode: z.string().trim().min(1).max(64).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    eventDate: isoDateString.optional(),
    ticketPrice: z.number().min(0, 'Ticket price must be >= 0').optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const searchEventsQuerySchema = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  startDate: isoDateString.optional(),
  endDate: isoDateString.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
});

export const addSeatsSchema = z.object({
  seats: z.number().int('Seats must be a whole number').min(1, 'Seats must be at least 1'),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
