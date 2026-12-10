import bcrypt from 'bcrypt';
import { closePool, pool } from '../config/db.js';
import { env } from '../config/env.js';

async function seedAdmin(): Promise<void> {
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);

  await pool.query(
    `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, 'admin')
      ON CONFLICT (email) DO NOTHING;
    `,
    [env.ADMIN_NAME, env.ADMIN_EMAIL.toLowerCase(), passwordHash],
  );

  console.log(`Seeded admin account: ${env.ADMIN_EMAIL.toLowerCase()}`);
}

seedAdmin()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('Seed failed:', err);
    await closePool();
    process.exit(1);
  });
