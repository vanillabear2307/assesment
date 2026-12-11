import type { Request, Response } from 'express';
import {
  searchEventsQuerySchema,
  type AddSeatsInput,
  type CreateEventInput,
  type UpdateEventInput,
} from './events.schema.js';
import {
  addSeatsToEvent,
  cancelEvent,
  createEvent,
  deleteEvent,
  getEventById,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from './events.service.js';

export async function listEventsHandler(_req: Request, res: Response): Promise<void> {
  const events = await listUpcomingEvents();
  res.status(200).json(events);
}

export async function searchEventsHandler(req: Request, res: Response): Promise<void> {
  const filters = searchEventsQuerySchema.parse(req.query);
  const events = await searchEvents(filters);
  res.status(200).json(events);
}

export async function getEventHandler(req: Request, res: Response): Promise<void> {
  const event = await getEventById(String(req.params.id));
  res.status(200).json(event);
}

export async function createEventHandler(req: Request, res: Response): Promise<void> {
  const event = await createEvent(req.body as CreateEventInput);
  res.status(201).json(event);
}

export async function updateEventHandler(req: Request, res: Response): Promise<void> {
  const event = await updateEvent(String(req.params.id), req.body as UpdateEventInput);
  res.status(200).json(event);
}

export async function addSeatsHandler(req: Request, res: Response): Promise<void> {
  const { seats } = req.body as AddSeatsInput;
  const event = await addSeatsToEvent(String(req.params.id), seats);
  res.status(200).json(event);
}

export async function cancelEventHandler(req: Request, res: Response): Promise<void> {
  const result = await cancelEvent(String(req.params.id));
  res.status(200).json(result);
}

export async function deleteEventHandler(req: Request, res: Response): Promise<void> {
  await deleteEvent(String(req.params.id));
  res.status(200).json({ message: 'Event deleted' });
}
