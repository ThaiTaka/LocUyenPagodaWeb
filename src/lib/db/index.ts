import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { env } from '../env';
import { fold } from '../text';
import * as schema from './schema';

export type Db = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

/** Opens (and migrates) a database. Pass ":memory:" in tests. */
export function createDb(path: string, migrationsFolder = env.migrationsDir): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const client = new Database(path);
  client.pragma('journal_mode = WAL');
  client.pragma('busy_timeout = 5000');
  client.pragma('foreign_keys = ON');
  client.pragma('synchronous = NORMAL');
  // Accent- and case-insensitive matching for Vietnamese keyword filters.
  client.function('fold', { deterministic: true }, (value) => fold(String(value ?? '')));
  const db = drizzle(client, { schema }) as Db;
  migrate(db, { migrationsFolder });
  return db;
}

let shared: Db | undefined;

/** Process-wide connection, opened on first use so that building never touches a database. */
export const getDb = () => (shared ??= createDb(env.databasePath));
