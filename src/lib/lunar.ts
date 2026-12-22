// Vietnamese lunar calendar (UTC+7), after Ho Ngoc Duc's astronomical algorithm.
const TZ = 7;
const { PI, floor, sin } = Math;
const RAD = PI / 180;

/** Julian day number of a Gregorian date. */
function toJd(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000) + 2_440_588;
}

const fromJd = (jd: number) => new Date((jd - 2_440_588) * 86_400_000).toISOString().slice(0, 10);

/** Day number of the k-th new moon after 1900-01-01. */
function newMoonDay(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const mean =
    2415020.75933 +
    29.53058868 * k +
    0.0001178 * T2 -
    0.000000155 * T3 +
    0.00033 * sin((166.56 + 132.87 * T - 0.009173 * T2) * RAD);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mp = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  const correction =
    (0.1734 - 0.000393 * T) * sin(M * RAD) +
    0.0021 * sin(2 * RAD * M) -
    0.4068 * sin(Mp * RAD) +
    0.0161 * sin(2 * RAD * Mp) -
    0.0004 * sin(3 * RAD * Mp) +
    0.0104 * sin(2 * RAD * F) -
    0.0051 * sin((M + Mp) * RAD) -
    0.0074 * sin((M - Mp) * RAD) +
    0.0004 * sin((2 * F + M) * RAD) -
    0.0004 * sin((2 * F - M) * RAD) -
    0.0006 * sin((2 * F + Mp) * RAD) +
    0.001 * sin((2 * F - Mp) * RAD) +
    0.0005 * sin((2 * Mp + M) * RAD);
  const deltaT =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return floor(mean + correction - deltaT + 0.5 + TZ / 24);
}

/** Sun longitude sector (0-11, 30 degrees each) at local midnight of a day. */
function sunSector(jd: number): number {
  const T = (jd - 0.5 - TZ / 24 - 2451545.0) / 36525;
  const T2 = T * T;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  const DL =
    (1.9146 - 0.004817 * T - 0.000014 * T2) * sin(RAD * M) +
    (0.019993 - 0.000101 * T) * sin(RAD * 2 * M) +
    0.00029 * sin(RAD * 3 * M);
  let L = (L0 + DL) * RAD;
  L -= PI * 2 * floor(L / (PI * 2));
  return floor((L / PI) * 6);
}

/** Start of lunar month 11 (the one containing the winter solstice). */
function month11(year: number): number {
  const k = floor((toJd(year, 12, 31) - 2415021) / 29.530588853);
  const start = newMoonDay(k);
  return sunSector(start) >= 9 ? newMoonDay(k - 1) : start;
}

/** Offset of the leap month within a 13-month lunar year. */
function leapOffset(a11: number): number {
  const k = floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let i = 1;
  let arc = sunSector(newMoonDay(k + i));
  let last: number;
  do {
    last = arc;
    i++;
    arc = sunSector(newMoonDay(k + i));
  } while (arc !== last && i < 14);
  return i - 1;
}

/** Solar date (YYYY-MM-DD) of a non-leap lunar day in lunar year `year`. */
export function lunarToSolar(day: number, month: number, year: number): string {
  const a11 = month11(month < 11 ? year - 1 : year);
  const b11 = month11(month < 11 ? year : year + 1);
  const k = floor(0.5 + (a11 - 2415021.076998695) / 29.530588853);
  let offset = month - 11;
  if (offset < 0) offset += 12;
  if (b11 - a11 > 365 && offset >= leapOffset(a11)) offset += 1;
  return fromJd(newMoonDay(k + offset) + day - 1);
}

/** Lunar day of month (1-30) of a solar date given as YYYY-MM-DD. */
export function lunarDayOf(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  const jd = toJd(year, month, day);
  const k = floor((jd - 2415021.076998695) / 29.530588853);
  let start = newMoonDay(k + 1);
  if (start > jd) start = newMoonDay(k);
  return jd - start + 1;
}

export interface LunarEvent {
  lunarMonth: number;
  lunarDay: number;
}

/** Occurrences of the given events on or after `from`, soonest first. */
export function upcomingEvents<T extends LunarEvent>(events: T[], from: string, limit: number) {
  const year = Number(from.slice(0, 4));
  return [year - 1, year, year + 1]
    .flatMap((lunarYear) =>
      events.map((event) => ({
        ...event,
        date: lunarToSolar(event.lunarDay, event.lunarMonth, lunarYear),
      })),
    )
    .filter((event) => event.date >= from)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}
