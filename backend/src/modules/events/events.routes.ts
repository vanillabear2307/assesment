import { Router } from 'express';
import { requireAdmin, requireAuth, requireUser } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { bookEventHandler } from '../bookings/bookings.controller.js';
import { bookEventSchema } from '../bookings/bookings.schema.js';
import {
  addSeatsHandler,
  cancelEventHandler,
  createEventHandler,
  deleteEventHandler,
  getEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from './events.controller.js';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './events.schema.js';

export const eventsRouter = Router();

// All event endpoints require authentication
eventsRouter.use(requireAuth);

// Authenticated read routes (/search must come before /:id)
eventsRouter.get('/', listEventsHandler);
eventsRouter.get('/search', validate(searchEventsQuerySchema, 'query'), searchEventsHandler);
eventsRouter.get('/:id', validate(eventIdParamSchema, 'params'), getEventHandler);
eventsRouter.post(
  '/:id/book',
  requireUser,
  validate(eventIdParamSchema, 'params'),
  validate(bookEventSchema),
  bookEventHandler,
);

// Admin-only write routes
eventsRouter.post('/', requireAdmin, validate(createEventSchema), createEventHandler);
eventsRouter.put(
  '/:id',
  requireAdmin,
  validate(eventIdParamSchema, 'params'),
  validate(updateEventSchema),
  updateEventHandler,
);
eventsRouter.post(
  '/:id/add-seats',
  requireAdmin,
  validate(eventIdParamSchema, 'params'),
  validate(addSeatsSchema),
  addSeatsHandler,
);
eventsRouter.post(
  '/:id/cancel',
  requireAdmin,
  validate(eventIdParamSchema, 'params'),
  cancelEventHandler,
);
eventsRouter.delete(
  '/:id',
  requireAdmin,
  validate(eventIdParamSchema, 'params'),
  deleteEventHandler,
);
