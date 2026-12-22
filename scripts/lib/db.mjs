// Shared by the maintenance scripts. Plain JavaScript so it runs on the VPS with --prod installs.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

try {
  process.loadEnvFile();
} catch {
  // No .env in the working directory: the environment is already set.
}

export const root = fileURLToPath(new URL('../..', import.meta.url));

export function openDb(path = process.env.DATABASE_PATH || './data/app.db') {
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');
  migrate(drizzle(db), {
    migrationsFolder: process.env.MIGRATIONS_DIR || `${root}/drizzle`,
  });
  return db;
}

/** INSERT from a plain object; column names come from the calling script only. */
export function insert(db, table, row) {
  const columns = Object.keys(row);
  const values = columns.map((column) =>
    typeof row[column] === 'boolean' ? Number(row[column]) : row[column],
  );
  return db
    .prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    )
    .run(...values).lastInsertRowid;
}
