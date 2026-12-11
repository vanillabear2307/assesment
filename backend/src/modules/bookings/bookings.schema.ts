import { z } from 'zod';

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID'),
});

export const bookEventSchema = z.object({
  tickets: z
    .number()
    .int('Number of tickets must be a whole number')
    .min(1, 'Number of tickets must be at least 1'),
});

export type BookEventInput = z.infer<typeof bookEventSchema>;
