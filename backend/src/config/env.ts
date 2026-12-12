import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  DATABASE_SSL: z.enum(['true', 'false']).optional(),
  CORS_ORIGIN: z.string().optional(),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default('1d'),
  ADMIN_NAME: z.string().min(1).default('System Admin'),
  ADMIN_EMAIL: z.string().email().default('admin@example.com'),
  ADMIN_PASSWORD: z.string().min(8).default('AdminPassword123!'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export function getTestDatabaseUrl(): string {
  if (!env.TEST_DATABASE_URL) {
    throw new Error('TEST_DATABASE_URL must be set when running tests.');
  }
  if (env.TEST_DATABASE_URL === env.DATABASE_URL) {
    throw new Error(
      'TEST_DATABASE_URL must not match DATABASE_URL to prevent wiping the dev/prod database.',
    );
  }
  return env.TEST_DATABASE_URL;
}

export function getDatabaseUrl(): string {
  if (env.NODE_ENV === 'test') {
    return getTestDatabaseUrl();
  }
  return env.DATABASE_URL;
}
