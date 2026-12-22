import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { media, menu } from '@/lib/content/data';
import { CATEGORY_IDS, kinhSchema, pageSchema, postSchema } from '@/lib/content/schemas';

const path = (relative: string) => fileURLToPath(new URL(`../../${relative}`, import.meta.url));

// Content frontmatter is deliberately flat "key: value", so no YAML dependency is needed here.
function frontmatter(file: string): Record<string, unknown> {
  const block = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  return Object.fromEntries(
    block.split(/\r?\n/).map((line) => {
      const at = line.indexOf(':');
      const raw = line.slice(at + 1).trim();
      const value = raw.startsWith('"')
        ? raw.slice(1, -1)
        : raw === 'true' || raw === 'false'
          ? raw === 'true'
          : Number(raw);
      return [line.slice(0, at), value];
    }),
  );
}

const markdownIn = (dir: string) =>
  readdirSync(path(dir))
    .filter((name) => name.endsWith('.md'))
    .map((name) => path(`${dir}/${name}`));

describe('content schemas', () => {
  it.each(CATEGORY_IDS)('every post in %s is valid', (category) => {
    const files = markdownIn(`content/posts/${category}`);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(() => postSchema.parse(frontmatter(file)), file).not.toThrow();
    }
  });

  it('kinh and pages are valid', () => {
    for (const file of markdownIn('content/kinh')) kinhSchema.parse(frontmatter(file));
    for (const file of markdownIn('content/pages')) pageSchema.parse(frontmatter(file));
  });

  it('rejects a post with a malformed date or YouTube id', () => {
    const base = { title: 'a', summary: 'b', date: '2026-01-01' };
    expect(postSchema.safeParse({ ...base, date: '1/1/2026' }).success).toBe(false);
    expect(postSchema.safeParse({ ...base, youtubeId: 'x"><script>' }).success).toBe(false);
  });

  it('menu item ids are unique', () => {
    const ids = menu.groups.flatMap((group) => group.items.map((item) => item.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every media entry has a local fallback, and remote ones are attributed', () => {
    for (const entry of media) {
      expect(existsSync(path(`public${entry.fallback}`)), entry.id).toBe(true);
      if (entry.sourceUrl) expect(entry.licenseUrl, entry.id).not.toBeNull();
    }
  });
});
