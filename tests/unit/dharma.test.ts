import { describe, expect, it } from 'vitest';
import { NOBLE_PATH, verseOfDay, VERSES } from '@/lib/dharma';

describe('dharma content', () => {
  it('rotates through every verse, one per day', () => {
    const days = VERSES.map((_, i) => verseOfDay(`2026-12-${String(i + 1).padStart(2, '0')}`).no);
    expect(new Set(days).size).toBe(VERSES.length);
    expect(verseOfDay('2026-12-22')).toBe(verseOfDay('2026-12-22'));
  });

  it('lists the eight factors of the noble path', () => {
    expect(NOBLE_PATH).toHaveLength(8);
  });
});
