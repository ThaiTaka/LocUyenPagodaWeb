import { describe, expect, it } from 'vitest';
import { lunarEvents } from '@/lib/content/data';
import { lunarToSolar, upcomingEvents } from '@/lib/lunar';

describe('Vietnamese lunar calendar', () => {
  it.each([
    [1, 1, 2025, '2025-01-29'],
    [1, 1, 2026, '2026-02-17'],
    [1, 1, 2027, '2027-02-06'],
    // 2007: Vietnamese Tết falls a day before the Chinese new year (UTC+7 vs UTC+8).
    [1, 1, 2007, '2007-02-17'],
    [15, 1, 2026, '2026-03-03'],
    [15, 4, 2026, '2026-05-31'],
    // 2025 has a leap sixth month, which shifts the seventh.
    [15, 7, 2025, '2025-09-06'],
    [15, 7, 2026, '2026-08-27'],
  ])('lunar %i/%i/%i is %s', (day, month, year, solar) => {
    expect(lunarToSolar(day, month, year)).toBe(solar);
  });

  it('lists upcoming events soonest first, including ones from the previous lunar year', () => {
    const events = upcomingEvents(lunarEvents, '2027-01-01', 3);
    expect(events.map((event) => event.id)).toEqual([
      'thanh-dao',
      'ram-thang-gieng',
      'quan-am-dan-sanh',
    ]);
    expect(events.every((event) => event.date >= '2027-01-01')).toBe(true);
  });
});
