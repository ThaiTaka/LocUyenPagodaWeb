// Runtime configuration. Read from process.env (never import.meta.env, which would bake
// secrets into the build output).
import { randomBytes } from 'node:crypto';

const get = (name: string, fallback = '') => process.env[name] || fallback;
const devSecret = randomBytes(32).toString('hex');

export const env = {
  get production() {
    return process.env.NODE_ENV === 'production';
  },
  get siteUrl() {
    return get('SITE_URL', 'http://localhost:4321').replace(/\/$/, '');
  },
  get databasePath() {
    return get('DATABASE_PATH', './data/app.db');
  },
  get migrationsDir() {
    return get('MIGRATIONS_DIR', './drizzle');
  },
  get uploadDir() {
    return get('UPLOAD_DIR', './uploads');
  },
  get sessionSecret() {
    const value = get('SESSION_SECRET');
    if (value.length >= 32 && !value.startsWith('change-me')) return value;
    if (this.production) {
      throw new Error('SESSION_SECRET must be a random string of at least 32 characters.');
    }
    return devSecret;
  },
  get forumPremoderation() {
    return process.env.FORUM_PREMODERATION !== 'false';
  },
  /** Anything but "false" keeps crawlers out. */
  get noindex() {
    return process.env.SITE_NOINDEX !== 'false';
  },
  get smtpUrl() {
    return get('SMTP_URL');
  },
  get mailFrom() {
    return get('MAIL_FROM');
  },
};
