import bcrypt from 'bcrypt';
import { closePool, pool } from '../config/db.js';
import { env } from '../config/env.js';

async function seedUsers(): Promise<void> {
  const adminPasswordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  const demoUserPasswordHash = await bcrypt.hash('UserPassword123!', 10);

  const accounts: Array<{ name: string; email: string; passwordHash: string; role: 'admin' | 'user' }> = [
    {
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL.toLowerCase(),
      passwordHash: adminPasswordHash,
      role: 'admin',
    },
    {
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: demoUserPasswordHash,
      role: 'user',
    },
    {
      name: 'Charlie',
      email: 'charlie@example.com',
      passwordHash: demoUserPasswordHash,
      role: 'user',
    },
  ];

  for (const account of accounts) {
    await pool.query(
      `
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO NOTHING;
      `,
      [account.name, account.email, account.passwordHash, account.role],
    );
  }

  console.log(`Seeded accounts: ${accounts.map((a) => a.email).join(', ')}`);
}

seedUsers()
  .then(async () => {
    await closePool();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('Seed failed:', err);
    await closePool();
    process.exit(1);
  });
