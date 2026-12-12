import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp, createCorsOptions } from '../../src/app.js';
import { createPoolConfig } from '../../src/config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendPkgPath = path.resolve(__dirname, '../../package.json');
const ciWorkflowPath = path.resolve(__dirname, '../../../.github/workflows/ci.yml');

describe('Backend deployment configuration', () => {
  describe('createCorsOptions & CORS enforcement', () => {
    it('allows all origins when CORS_ORIGIN is unset, blank, or *', () => {
      expect(createCorsOptions(undefined)).toEqual({ origin: true });
      expect(createCorsOptions('')).toEqual({ origin: true });
      expect(createCorsOptions('   ')).toEqual({ origin: true });
      expect(createCorsOptions('*')).toEqual({ origin: true });
    });

    it('parses comma-separated CORS_ORIGIN values and trims whitespace', () => {
      expect(
        createCorsOptions(' https://app.vercel.app , http://localhost:5173 '),
      ).toEqual({
        origin: ['https://app.vercel.app', 'http://localhost:5173'],
      });
    });

    it('enforces allowed origins on HTTP responses when CORS_ORIGIN is configured', async () => {
      const restrictedApp = createApp('https://app.vercel.app');

      const allowedRes = await request(restrictedApp)
        .get('/api/health')
        .set('Origin', 'https://app.vercel.app');
      expect(allowedRes.status).toBe(200);
      expect(allowedRes.headers['access-control-allow-origin']).toBe(
        'https://app.vercel.app',
      );

      const disallowedRes = await request(restrictedApp)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');
      expect(disallowedRes.status).toBe(200);
      expect(disallowedRes.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('createPoolConfig', () => {
    const localUrl = 'postgresql://postgres:postgres@localhost:5432/event_booking';

    it('does not enable SSL by default in development or test', () => {
      expect(createPoolConfig(localUrl, { nodeEnv: 'development' })).toEqual({
        connectionString: localUrl,
      });
      expect(createPoolConfig(localUrl, { nodeEnv: 'test' })).toEqual({
        connectionString: localUrl,
      });
    });

    it('enables SSL with rejectUnauthorized=false in production, with DATABASE_SSL=true, or with sslmode=require', () => {
      expect(createPoolConfig(localUrl, { nodeEnv: 'production' })).toEqual({
        connectionString: localUrl,
        ssl: { rejectUnauthorized: false },
      });

      expect(
        createPoolConfig(localUrl, { nodeEnv: 'development', databaseSsl: 'true' }),
      ).toEqual({
        connectionString: localUrl,
        ssl: { rejectUnauthorized: false },
      });

      const sslUrl = `${localUrl}?sslmode=require`;
      expect(createPoolConfig(sslUrl, { nodeEnv: 'development' })).toEqual({
        connectionString: sslUrl,
        ssl: { rejectUnauthorized: false },
      });
    });

    it('allows explicitly disabling SSL with DATABASE_SSL=false even in production', () => {
      expect(
        createPoolConfig(localUrl, { nodeEnv: 'production', databaseSsl: 'false' }),
      ).toEqual({
        connectionString: localUrl,
      });
    });
  });

  describe('production package.json scripts', () => {
    it('defines node-based migrate:prod, seed:prod, and seed:demo:prod scripts', () => {
      const pkg = JSON.parse(fs.readFileSync(backendPkgPath, 'utf8')) as {
        scripts: Record<string, string>;
      };

      expect(pkg.scripts['migrate:prod']).toBe('node dist/db/migrate.js');
      expect(pkg.scripts['seed:prod']).toBe('node dist/db/seed.js');
      expect(pkg.scripts['seed:demo:prod']).toBe('node dist/db/seed-demo.js');
    });
  });

  describe('CD deploy job (.github/workflows/ci.yml)', () => {
    it('defines a deploy job that runs only on push to main after backend and frontend pass', () => {
      const workflow = fs.readFileSync(ciWorkflowPath, 'utf8');

      expect(workflow).toMatch(/^\s{2}deploy:\s*$/m);
      expect(workflow).toMatch(/needs:\s*\[backend,\s*frontend\]/);
      expect(workflow).toMatch(
        /if:\s*github\.event_name\s*==\s*'push'\s*&&\s*github\.ref\s*==\s*'refs\/heads\/main'/,
      );
    });

    it('triggers backend and Vercel deploy hooks when their repository secrets are configured', () => {
      const workflow = fs.readFileSync(ciWorkflowPath, 'utf8');

      expect(workflow).toContain('secrets.BACKEND_DEPLOY_HOOK_URL');
      expect(workflow).toContain('secrets.VERCEL_DEPLOY_HOOK_URL');
      expect(workflow).toContain('curl -fsSL -X POST');
    });
  });
});
