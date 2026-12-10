import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { pool } from '../../src/config/db.js';
import { env } from '../../src/config/env.js';
import { resetTestDb, setupTestDb, teardownTestDb } from '../helpers/test-db.js';

describe('Auth API (POST /api/auth/register, POST /api/auth/login)', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await resetTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new standard user, hashes password in DB, and returns 201 with JWT', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Smith',
        email: 'Alice@Example.com',
        password: 'SecurePassword123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        id: expect.any(String),
        name: 'Alice Smith',
        email: 'alice@example.com',
        role: 'user',
      });
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.password_hash).toBeUndefined();

      const dbRow = await pool.query<{ email: string; password_hash: string; role: string }>(
        'SELECT email, password_hash, role FROM users WHERE email = $1',
        ['alice@example.com'],
      );
      expect(dbRow.rowCount).toBe(1);
      expect(dbRow.rows[0].role).toBe('user');
      expect(dbRow.rows[0].password_hash).not.toBe('SecurePassword123!');
      expect(await bcrypt.compare('SecurePassword123!', dbRow.rows[0].password_hash)).toBe(true);
    });

    it('always assigns role "user" even if caller sends role: "admin"', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'SecurePassword123!',
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe('user');

      const dbRow = await pool.query<{ role: string }>(
        'SELECT role FROM users WHERE email = $1',
        ['sneaky@example.com'],
      );
      expect(dbRow.rows[0].role).toBe('user');
    });

    it('rejects duplicate email (case-insensitive) with 409 Conflict', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice Smith',
        email: 'alice@example.com',
        password: 'SecurePassword123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Clone',
        email: 'ALICE@example.com',
        password: 'AnotherPassword123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.error).toEqual(expect.any(String));
    });

    it('rejects invalid input (missing name, bad email, short password) with 400 Bad Request', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toEqual(expect.any(String));
      expect(Array.isArray(res.body.details)).toBe(true);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a registered user and returns a valid JWT with user claims', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Jones',
        email: 'bob@example.com',
        password: 'BobPassword123!',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'BobPassword123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        id: expect.any(String),
        name: 'Bob Jones',
        email: 'bob@example.com',
        role: 'user',
      });
      expect(res.body.user.password_hash).toBeUndefined();

      const decoded = jwt.verify(res.body.token, env.JWT_SECRET) as {
        sub: string;
        email: string;
        role: string;
      };
      expect(decoded.sub).toBe(res.body.user.id);
      expect(decoded.email).toBe('bob@example.com');
      expect(decoded.role).toBe('user');
    });

    it('logs in a seeded admin user with role "admin" in user object and JWT', async () => {
      const passwordHash = await bcrypt.hash('AdminSecret123!', 10);
      await pool.query(
        `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
        ['System Admin', 'admin@example.com', passwordHash],
      );

      const res = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminSecret123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe('admin');

      const decoded = jwt.verify(res.body.token, env.JWT_SECRET) as { role: string };
      expect(decoded.role).toBe('admin');
    });

    it('rejects wrong password with 401 Unauthorized', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Jones',
        email: 'bob@example.com',
        password: 'BobPassword123!',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toEqual(expect.any(String));
    });

    it('rejects non-existent email with 401 Unauthorized', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'SomePassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toEqual(expect.any(String));
    });

    it('rejects malformed login payload with 400 Bad Request', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bad-email',
        password: '',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toEqual(expect.any(String));
    });
  });
});
