import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { cancelBookingHandler, myBookingsHandler } from './bookings.controller.js';
import { bookingIdParamSchema } from './bookings.schema.js';

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth);

bookingsRouter.get('/me', myBookingsHandler);
bookingsRouter.post('/:id/cancel', validate(bookingIdParamSchema, 'params'), cancelBookingHandler);
