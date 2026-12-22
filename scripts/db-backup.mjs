// Consistent copy of the live database through SQLite's online backup API, then verified.
// Usage: node scripts/db-backup.mjs <output file>
import Database from 'better-sqlite3';

try {
  process.loadEnvFile();
} catch {
  // Environment already set.
}

const target = process.argv[2];
if (!target) {
  console.error('Usage: node scripts/db-backup.mjs <output file>');
  process.exit(1);
}
const source = new Database(process.env.DATABASE_PATH || './data/app.db', { fileMustExist: true });
await source.backup(target);
source.close();

const copy = new Database(target);
const result = copy.pragma('integrity_check', { simple: true });
// Leave a single self-contained file.
copy.pragma('journal_mode = DELETE');
copy.close();
if (result !== 'ok') {
  console.error(`Integrity check failed: ${result}`);
  process.exit(1);
}
console.log(`Database backed up to ${target}`);
