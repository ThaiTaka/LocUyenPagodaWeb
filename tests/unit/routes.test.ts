import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATEGORY_IDS } from '@/lib/content/schemas';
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
    const isCategory = (CATEGORY_IDS as readonly string[]).includes(name);
    expect(isCategory || page(`${name}.astro`) || page(`${name}/index.astro`)).toBe(true);
  });

  it('every category is labelled', () => {
    expect(Object.keys(CATEGORIES).sort()).toEqual([...CATEGORY_IDS].sort());
  });

  it('formats dates the Vietnamese way', () => {
    expect(formatDate('2026-12-22')).toBe('22/12/2026');
  });
});
