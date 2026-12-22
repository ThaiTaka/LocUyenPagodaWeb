import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import forum from '../../content/forum.json';
import menu from '../../content/uyen-lac-vien/menu.json';
import lunarEvents from '../../content/ram-le.json';
import { media, siteDefaults as site } from '@/lib/content/data';
import { imageSources } from '@/lib/content/media';
import { LISTED_CATEGORIES } from '@/lib/categories';
import { kinhSchema, pageSchema, postSchema } from '@/lib/content/schemas';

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

describe('sample datasheet', () => {
  it.each([
    ['content/posts/thong-bao', 4],
    ['content/posts/khoa-tu', 3],
    ['content/posts/giang-phap', 4],
    ['content/posts/tu-thien', 3],
    ['content/kinh', 4],
  ])('%s holds at least %i entries', (dir, minimum) => {
    expect(markdownIn(dir as string).length).toBeGreaterThanOrEqual(minimum as number);
  });

  it('pins exactly one notice, and it is the newest', () => {
    const notices = markdownIn('content/posts/thong-bao').map(frontmatter);
    const pinned = notices.filter((notice) => notice.pinned);
    expect(pinned).toHaveLength(1);
    const newest = notices
      .map((notice) => String(notice.date))
      .sort()
      .at(-1);
    expect(pinned[0]!.date).toBe(newest);
  });

  it('features the main festivals and keeps the official contact details', () => {
    const featured = lunarEvents.filter((event) => event.featured).map((event) => event.id);
    expect(featured).toEqual(['ram-thang-gieng', 'quan-am-dan-sanh', 'phat-dan', 'vu-lan']);
    expect(site.phone).toBe('0905121907');
    expect(site.email).toBe('vientang9@gmail.com');
  });

  it('forum seed covers every moderation state and comments point at real topics', () => {
    const entries = [...forum.topics, ...forum.comments];
    expect(new Set(entries.map((entry) => entry.status))).toEqual(
      new Set(['approved', 'pending', 'reported']),
    );
    const topics = new Set(forum.topics.map((topic) => topic.id));
    expect(forum.comments.every((comment) => topics.has(comment.topicId))).toBe(true);
  });
});

describe('image fallback chain', () => {
  const entry = {
    source_type: 'google-ref',
    cachePath: '/media/ref/a.jpg',
    imageUrls: ['https://example.com/a.jpg'],
    fallback: '/media/fallback/temple.svg',
  };

  it('prefers the downloaded copy and always ends on the local SVG', () => {
    expect(imageSources(entry, false, () => true)).toEqual([
      '/media/ref/a.jpg',
      'https://example.com/a.jpg',
      '/media/fallback/temple.svg',
    ]);
    expect(imageSources(entry, false, () => false)[0]).toBe('https://example.com/a.jpg');
  });

  it('never shows unlicensed photos on a public site', () => {
    expect(imageSources(entry, true, () => true)).toEqual(['/media/fallback/temple.svg']);
  });

  it('flags every temple and dish photo for a licence review', () => {
    for (const item of media) {
      expect(item.requires_license_review, item.id).toBe(item.source_type !== 'local-fallback');
    }
  });

  it('never leaves a temple photo without a source note', () => {
    for (const item of media.filter((m) => m.source_type.endsWith('-ref'))) {
      expect(item.cachePath, item.id).toMatch(/^\/media\/ref\//);
      expect(item.sourceUrl, item.id).not.toBeNull();
    }
  });
});

describe('content schemas', () => {
  it.each(LISTED_CATEGORIES)('every post in %s is valid', (category) => {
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
      if (entry.source_type === 'commons-licensed') {
        expect(entry.licenseUrl, entry.id).not.toBeNull();
      }
    }
  });
});
