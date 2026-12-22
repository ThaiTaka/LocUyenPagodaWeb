// Applies pending migrations from drizzle/. Safe to run repeatedly.
import { openDb } from './lib/db.mjs';

openDb().close();
console.log('Database is up to date.');
