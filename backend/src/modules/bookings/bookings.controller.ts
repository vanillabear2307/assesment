import type { Request, Response } from 'express';
import { UnauthorizedError } from '../../errors/app-error.js';
import type { BookEventInput } from './bookings.schema.js';
import { bookTickets, cancelBooking, listUserBookings } from './bookings.service.js';

export async function bookEventHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication token is required');
  }
  const { tickets } = req.body as BookEventInput;
  const booking = await bookTickets(req.user.id, String(req.params.id), tickets);
  res.status(201).json(booking);
}

export async function myBookingsHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication token is required');
  }
  const bookings = await listUserBookings(req.user.id);
  res.status(200).json(bookings);
}

export async function cancelBookingHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication token is required');
  }
  const booking = await cancelBooking(req.user.id, String(req.params.id));
  res.status(200).json(booking);
}
