import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { ConflictError, UnauthorizedError } from '../../errors/app-error.js';
import type { UserRole } from '../../types/express.js';
import { createUser, findUserByEmail, type UserRecord } from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export interface AuthResponse {
  user: PublicUser;
  token: string;
}

function toPublicUser(record: UserRecord): PublicUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    createdAt: record.created_at,
  };
}

function signToken(user: PublicUser): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };

  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    options,
  );
}

export async function registerUser(input: RegisterInput): Promise<AuthResponse> {
  const normalizedEmail = input.email.toLowerCase();

  const existing = await findUserByEmail(normalizedEmail);
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  try {
    const created = await createUser({
      name: input.name,
      email: normalizedEmail,
      passwordHash,
    });
    const user = toPublicUser(created);
    const token = signToken(user);
    return { user, token };
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: string }).code === '23505'
    ) {
      throw new ConflictError('An account with this email already exists');
    }
    throw err;
  }
}

export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  const normalizedEmail = input.email.toLowerCase();

  const record = await findUserByEmail(normalizedEmail);
  if (!record) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const passwordValid = await bcrypt.compare(input.password, record.password_hash);
  if (!passwordValid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const user = toPublicUser(record);
  const token = signToken(user);
  return { user, token };
}
