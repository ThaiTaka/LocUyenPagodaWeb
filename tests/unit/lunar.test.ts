import { describe, expect, it } from 'vitest';
import lunarEvents from '../../content/ram-le.json';
import { brandDefaults } from '@/lib/content/data';
import { lunarDayOf, lunarToSolar, upcomingEvents } from '@/lib/lunar';
import { openingToday } from '@/lib/opening';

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

describe('opening hours', () => {
  it('knows the lunar day, including inside a leap month', () => {
    expect(lunarDayOf('2026-02-17')).toBe(1);
    expect(lunarDayOf('2026-03-03')).toBe(15);
    expect(lunarDayOf(lunarToSolar(15, 7, 2026))).toBe(15);
  });

  it('uses Vietnam time, with rằm and mùng một overriding the week', () => {
    const at = (iso: string) => openingToday(brandDefaults.openingHours, new Date(iso));
    // Wednesday 2026-12-23, 15th day of the eleventh lunar month.
    expect(at('2026-12-23T07:30:00+07:00')).toMatchObject({ isOpen: true, row: { when: 'lunar' } });
    expect(at('2026-12-21T09:59:00+07:00')).toMatchObject({ isOpen: false });
    expect(at('2026-12-21T03:00:00Z')).toMatchObject({ isOpen: true, row: { when: 'weekday' } });
    expect(at('2026-12-26T08:00:00+07:00')).toMatchObject({ row: { when: 'weekend' } });
  });
});
