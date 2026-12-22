import { describe, expect, it } from 'vitest';
import { removeSample, seedBase, seedSample } from '../../scripts/lib/seed.mjs';
import { listMenu } from '@/lib/services/menu';
import { allPublished, listPublished } from '@/lib/services/posts';
import { actor, memoryDb } from './helpers';

const count = (db: ReturnType<typeof memoryDb>, table: string) =>
  (db.$client.prepare(`select count(*) as n from ${table}`).get() as { n: number }).n;

describe('seed data', () => {
  it('can be applied twice and removed without touching reference content', () => {
    const db = memoryDb();
    for (let i = 0; i < 2; i++) {
      seedBase(db.$client);
      seedSample(db.$client, { passwordHash: 'x' });
    }
    expect(allPublished(db, 'kinh')).toHaveLength(6);
    expect(allPublished(db, 'ram-le').filter((post) => post.featured)).toHaveLength(4);
    expect(listPublished(db, 'thong-bao').rows[0]!.pinned).toBe(true);
    expect(listMenu(db).flatMap((group) => group.items)).toHaveLength(17);
    expect(count(db, 'users')).toBe(4);
    actor(db, 'member');

    removeSample(db.$client);
    for (const table of ['menu_items', 'topics', 'comments', 'reports', 'submissions']) {
      expect(count(db, table), table).toBe(0);
    }
    expect(count(db, 'users')).toBe(1);
    expect(allPublished(db, 'kinh')).toHaveLength(6);
    expect(listPublished(db, 'tin-tuc').rows).toHaveLength(0);
  });
});
