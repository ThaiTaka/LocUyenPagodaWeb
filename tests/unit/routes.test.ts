import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CATEGORY_IDS, LISTED_CATEGORIES } from '@/lib/categories';
import { requiredPermission } from '@/lib/rbac/guards';
import { CATEGORIES, FOOTER_NAV, formatDate, MAIN_NAV } from '@/lib/routes';

const page = (file: string) => existsSync(new URL(`../../src/pages/${file}`, import.meta.url));

describe('routes', () => {
  it('main menu lists the six sections in order', () => {
    expect(MAIN_NAV.map((item) => item.label)).toEqual([
      'Thông tin',
      'Tin tức',
      'Giảng pháp',
      'Khóa tu',
      'Từ thiện',
      'Quán chay',
    ]);
  });

  it.each([...MAIN_NAV, ...FOOTER_NAV].map((item) => item.href))('%s has a page', (href) => {
    const name = href.slice(1);
    const isCategory = (LISTED_CATEGORIES as readonly string[]).includes(name);
    expect(isCategory || page(`${name}.astro`) || page(`${name}/index.astro`)).toBe(true);
  });

  it('every category is labelled', () => {
    expect(Object.keys(CATEGORIES).sort()).toEqual([...CATEGORY_IDS].sort());
  });

  it('formats dates the Vietnamese way', () => {
    expect(formatDate('2026-12-22')).toBe('22/12/2026');
  });
});

describe('route hygiene', () => {
  const root = fileURLToPath(new URL('../../src/pages', import.meta.url));
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.(astro|ts)$/.test(file));
  const source = (file: string) => readFileSync(`${root}/${file}`, 'utf8');
  const path = (file: string) =>
    `/${file.replace(/\.(astro|ts)$/, '').replace(/(^|\/)index$/, '')}`;

  it('every admin page is behind the route guard', () => {
    const admin = files.filter((file) => file.startsWith('quan-tri'));
    expect(admin.length).toBeGreaterThanOrEqual(9);
    for (const file of admin) expect(requiredPermission(path(file)), file).not.toBeNull();
  });

  it('every POST form carries the CSRF field', () => {
    const astro = [...files.map((file) => `pages/${file}`), 'components', 'layouts']
      .flatMap((entry) => {
        const base = fileURLToPath(new URL(`../../src/${entry}`, import.meta.url));
        return entry.startsWith('pages/')
          ? [base]
          : readdirSync(base)
              .filter((name) => name.endsWith('.astro'))
              .map((name) => `${base}/${name}`);
      })
      .filter((file) => file.endsWith('.astro'));
    for (const file of astro) {
      const text = readFileSync(file, 'utf8');
      const forms = text.match(/<form[^>]*method="post"/g)?.length ?? 0;
      const fields = text.match(/<Csrf \/>/g)?.length ?? 0;
      expect(fields, file).toBe(forms);
    }
  });

  it('no page is prerendered, so sessions and database content are always current', () => {
    for (const file of files) expect(source(file), file).not.toContain('prerender = true');
  });
});
