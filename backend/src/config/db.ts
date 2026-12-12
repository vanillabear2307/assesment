import { Pool, type PoolClient, type PoolConfig } from 'pg';
import { env, getDatabaseUrl } from './env.js';

export interface PoolSslOptions {
  nodeEnv?: string;
  databaseSsl?: string;
}

export function createPoolConfig(
  connectionString: string,
  options: PoolSslOptions = {},
): PoolConfig {
  const { nodeEnv = env.NODE_ENV, databaseSsl = env.DATABASE_SSL } = options;
  const shouldUseSsl =
    databaseSsl === 'true' ||
    (databaseSsl !== 'false' &&
      (nodeEnv === 'production' || connectionString.includes('sslmode=require')));

  if (shouldUseSsl) {
    return {
      connectionString,
      ssl: { rejectUnauthorized: false },
    };
  }

  return { connectionString };
}

export const pool = new Pool(createPoolConfig(getDatabaseUrl()));

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}
