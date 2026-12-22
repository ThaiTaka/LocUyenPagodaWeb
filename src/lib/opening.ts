import { lunarDayOf } from './lunar';
import { TIME_ZONE, todayInVietnam } from './time';

export interface OpeningRow {
  when: 'weekday' | 'weekend' | 'lunar';
  days: string;
  open: string;
  close: string;
}

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Rằm and mùng một override the weekly hours. */
export function openingToday(rows: OpeningRow[], now = new Date()) {
  const today = todayInVietnam(now);
  const lunarDay = lunarDayOf(today);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const byWhen = (when: OpeningRow['when']) => rows.find((row) => row.when === when);
  const row =
    ((lunarDay === 1 || lunarDay === 15) && byWhen('lunar')) ||
    byWhen(weekday === 0 || weekday === 6 ? 'weekend' : 'weekday');
  const time = clock.format(now);
  return { row, isOpen: Boolean(row && time >= row.open && time < row.close) };
}
