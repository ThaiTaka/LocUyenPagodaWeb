import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const lines = (path: string) =>
  read(path)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

describe('repository hygiene (P00)', () => {
  it('.env.example declares every variable required by the spec', () => {
    const keys = lines('.env.example')
      .filter((line) => !line.startsWith('#'))
      .map((line) => line.split('=')[0]);
    expect(keys).toEqual([
      'NODE_ENV',
      'HOST',
      'PORT',
      'SITE_URL',
      'DATABASE_PATH',
      'UPLOAD_DIR',
      'SESSION_SECRET',
      'ADMIN_EMAIL',
      'ADMIN_PASSWORD',
      'SEED_TEST_PASSWORD',
      'FORUM_PREMODERATION',
      'SMTP_URL',
      'MAIL_FROM',
      'SITE_NOINDEX',
    ]);
  });

  it('.env.example never ships real credentials', () => {
    const values = Object.fromEntries(
      lines('.env.example')
        .filter((line) => !line.startsWith('#'))
        .map((line) => line.split('=') as [string, string]),
    );
    expect(values.ADMIN_EMAIL).toBe('');
    expect(values.ADMIN_PASSWORD).toBe('');
    expect(values.SEED_TEST_PASSWORD).toBe('');
    expect(values.SITE_NOINDEX).toBe('true');
  });

  it('.gitignore keeps secrets, databases, uploads and build output out of Git', () => {
    const ignored = lines('.gitignore');
    for (const entry of [
      'node_modules/',
      'dist/',
      '.env*',
      '!.env.example',
      '*.db',
      '*.db-wal',
      '*.db-shm',
      'uploads/',
      'backups/',
      '.astro/',
      'playwright-report/',
      'test-results/',
    ]) {
      expect(ignored, `missing "${entry}"`).toContain(entry);
    }
  });

  it('pnpm may build better-sqlite3, and deploy ships that setting to the VPS', () => {
    expect(read('pnpm-workspace.yaml')).toMatch(/better-sqlite3: true/);
    expect(read('scripts/deploy.sh')).toContain('pnpm-workspace.yaml');
  });

  it('.gitattributes forces LF line endings', () => {
    const attrs = lines('.gitattributes');
    expect(attrs).toContain('* text=auto eol=lf');
    expect(attrs).toContain('*.sh text eol=lf');
  });

  it('.nvmrc pins Node 22 LTS', () => {
    expect(read('.nvmrc').trim()).toBe('22');
  });

  it('package.json pins the package manager and the quality-gate scripts', () => {
    const pkg = JSON.parse(read('package.json')) as {
      packageManager: string;
      scripts: Record<string, string>;
    };
    expect(pkg.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/);
    for (const script of ['lint', 'typecheck', 'test', 'build']) {
      expect(pkg.scripts, `missing script "${script}"`).toHaveProperty(script);
    }
  });
});
