import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import { requireAdmin, requireAuth } from '../../src/middleware/auth.middleware.js';
import { errorHandler } from '../../src/middleware/error.middleware.js';

function createTestApp() {
  const app = express();
  app.get('/protected', requireAuth, (req, res) => {
    res.status(200).json({ user: req.user });
  });
  app.get('/admin-only', requireAuth, requireAdmin, (req, res) => {
    res.status(200).json({ user: req.user });
  });
  app.use(errorHandler);
  return app;
}

describe('Auth Middleware (requireAuth, requireAdmin)', () => {
  const testApp = createTestApp();

  it('rejects requests without an Authorization header with 401', async () => {
    const res = await request(testApp).get('/protected');
    expect(res.status).toBe(401);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it('rejects malformed Authorization headers with 401', async () => {
    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', 'Token abc123');
    expect(res.status).toBe(401);
  });

  it('rejects invalid/tampered JWTs with 401', async () => {
    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(res.status).toBe(401);
  });

  it('rejects expired JWTs with 401', async () => {
    const expiredToken = jwt.sign(
      { sub: 'user-1', email: 'alice@example.com', role: 'user' },
      env.JWT_SECRET,
      { expiresIn: -10 },
    );

    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
  });

  it('attaches req.user and allows access for a valid JWT', async () => {
    const token = jwt.sign(
      { sub: 'user-1', email: 'alice@example.com', role: 'user' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );

    const res = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      role: 'user',
    });
  });

  it('rejects non-admin users on requireAdmin routes with 403', async () => {
    const userToken = jwt.sign(
      { sub: 'user-1', email: 'alice@example.com', role: 'user' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );

    const res = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it('allows admin users on requireAdmin routes with 200', async () => {
    const adminToken = jwt.sign(
      { sub: 'admin-1', email: 'admin@example.com', role: 'admin' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );

    const res = await request(testApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({
      id: 'admin-1',
      email: 'admin@example.com',
      role: 'admin',
    });
  });
});
