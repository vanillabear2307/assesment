import cors, { type CorsOptions } from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import { env } from './config/env.js';
import { NotFoundError } from './errors/app-error.js';
import { errorHandler } from './middleware/error.middleware.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { bookingsRouter } from './modules/bookings/bookings.routes.js';
import { eventsRouter } from './modules/events/events.routes.js';

export function createCorsOptions(corsOrigin?: string): CorsOptions {
  const trimmed = corsOrigin?.trim();
  if (!trimmed || trimmed === '*') {
    return { origin: true };
  }

  const origins = trimmed
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return origins.length > 0 ? { origin: origins } : { origin: true };
}

export function createApp(corsOrigin: string | undefined = env.CORS_ORIGIN): Express {
  const app = express();

  app.use(cors(createCorsOptions(corsOrigin)));
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/bookings', bookingsRouter);

  app.use((_req, _res, next) => {
    next(new NotFoundError('Route not found'));
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();
