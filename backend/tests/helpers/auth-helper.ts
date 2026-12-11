import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import type { UserRole } from '../../src/types/express.js';

export interface TestUserWithToken {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  token: string;
}

export async function createTestUser(options?: {
  name?: string;
  email?: string;
  password?: string;
  role?: UserRole;
}): Promise<TestUserWithToken> {
  const role: UserRole = options?.role ?? 'user';
  const suffix = Math.random().toString(36).slice(2, 8);
  const name = options?.name ?? (role === 'admin' ? 'Test Admin' : 'Test User');
  const email = (options?.email ?? `${role}-${suffix}@example.com`).toLowerCase();
  const password = options?.password ?? 'Password123!';
  const passwordHash = await bcrypt.hash(password, 10);

  const result = await pool.query<{ id: string; name: string; email: string; role: UserRole }>(
    `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, email, role;
    `,
    [name, email, passwordHash, role],
  );

  const user = result.rows[0];
  const token = jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );

  return { ...user, token };
}
