// Creates the first administrator from ADMIN_EMAIL / ADMIN_PASSWORD. An existing account is
// promoted; its password changes only with --reset-password.
import { hash } from '@node-rs/argon2';
import { insert, openDb } from './lib/db.mjs';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
if (!email || !email.includes('@') || password.length < 12) {
  console.error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in .env.');
  process.exit(1);
}

const db = openDb();
const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
if (!existing) {
  insert(db, 'users', {
    email,
    name: 'Quản trị viên',
    role: 'admin',
    password_hash: passwordHash,
    created_at: Date.now(),
  });
  console.log(`Administrator ${email} created.`);
} else {
  db.prepare("UPDATE users SET role = 'admin', locked = 0, sample = 0 WHERE id = ?").run(
    existing.id,
  );
  if (process.argv.includes('--reset-password')) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, existing.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
  }
  console.log(`Account ${email} is an administrator.`);
}
db.close();
console.log('Now remove ADMIN_PASSWORD from .env.');
