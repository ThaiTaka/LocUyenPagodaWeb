// pnpm db:seed                    reference content only (sutras, festivals, about page)
// pnpm db:seed --sample           plus demonstration data (and test accounts if SEED_TEST_PASSWORD)
// pnpm db:seed --remove-sample    deletes every demonstration row
import { hash } from '@node-rs/argon2';
import { openDb } from './lib/db.mjs';
import { removeSample, seedBase, seedSample, TEST_ACCOUNTS } from './lib/seed.mjs';

const db = openDb();
if (process.argv.includes('--remove-sample')) {
  removeSample(db);
  console.log('Sample data removed.');
} else {
  seedBase(db);
  console.log('Reference content is in place.');
  if (process.argv.includes('--sample')) {
    const password = process.env.SEED_TEST_PASSWORD;
    let passwordHash;
    if (password && process.env.NODE_ENV === 'production') {
      console.warn('Test accounts are never created when NODE_ENV=production.');
    } else if (password && password.length >= 8) {
      passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
    } else {
      console.warn('SEED_TEST_PASSWORD (8+ characters) is not set: no test accounts.');
    }
    seedSample(db, { passwordHash });
    console.log('Sample data added.');
    if (passwordHash)
      console.log(`Test accounts: ${TEST_ACCOUNTS.map(([email]) => email).join(', ')}`);
  }
}
db.close();
