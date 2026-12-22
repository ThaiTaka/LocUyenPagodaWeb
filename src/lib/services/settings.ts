import { z } from 'astro/zod';
import { eq } from 'drizzle-orm';
import { brandDefaults, siteDefaults } from '../content/data';
import type { Db } from '../db';
import { settings } from '../db/schema';
import type { OpeningRow } from '../opening';
import { authorize, type Actor } from './actor';
import { record } from './audit';
import { UPLOAD_NAME } from './uploads';
import * as v from './validation';

function read<T>(db: Db, key: string): T | undefined {
  const row = db.select().from(settings).where(eq(settings.key, key)).get();
  return row ? (JSON.parse(row.value) as T) : undefined;
}

function write(db: Db, key: string, value: unknown) {
  const json = JSON.stringify(value);
  db.insert(settings)
    .values({ key, value: json })
    .onConflictDoUpdate({ target: settings.key, set: { value: json } })
    .run();
}

const siteInput = z.object({
  name: v.text('tên chùa', 80),
  tagline: v.text('khẩu hiệu', 150),
  greeting: v.text('lời chào', 1000),
  responsible: v.text('người chịu trách nhiệm', 100),
  address: v.text('địa chỉ', 200),
  phone: v.phone,
  email: v.email,
});

const brandInput = z.object({
  name: v.text('tên quán', 80),
  subtitle: v.text('phụ đề', 100),
  slogan: v.text('khẩu hiệu', 150),
  description: v.text('mô tả', 1000),
  space: v.text('mô tả không gian', 1000),
});

export type SiteOverride = z.output<typeof siteInput> & { logo?: string };
export type BrandOverride = z.output<typeof brandInput>;

/** Defaults from content/site.json, overridden by what an admin saved. */
export function getSite(db: Db) {
  return { ...siteDefaults, logo: '', ...read<SiteOverride>(db, 'site') };
}

export function getBrand(db: Db) {
  const saved = read<BrandOverride>(db, 'brand');
  return {
    ...brandDefaults,
    ...saved,
    sample: saved ? false : brandDefaults.sample,
    openingHours: read<OpeningRow[]>(db, 'hours') ?? brandDefaults.openingHours,
    hoursAreSample: !read(db, 'hours') && brandDefaults.sample,
  };
}

export function saveSite(db: Db, actor: Actor | null, raw: unknown, logo?: string) {
  const user = authorize(actor, 'settings.manage');
  const data = v.parse(siteInput, raw);
  const before = getSite(db);
  const next: SiteOverride = { ...data, logo: before.logo };
  if (logo !== undefined) {
    next.logo = v.parse(
      z
        .string()
        .refine((value) => !value || (value.startsWith('u:') && UPLOAD_NAME.test(value.slice(2)))),
      logo,
    );
  }
  write(db, 'site', next);
  record(db, user, 'settings.site', 'site', next);
}

export function saveBrand(db: Db, actor: Actor | null, raw: unknown) {
  const user = authorize(actor, 'settings.manage');
  const data = v.parse(brandInput, raw);
  write(db, 'brand', data);
  record(db, user, 'settings.brand', 'brand', data);
}

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải theo dạng HH:MM.');
export const OPENING_ROWS = [
  { when: 'weekday', days: 'Thứ Hai – Thứ Sáu' },
  { when: 'weekend', days: 'Thứ Bảy – Chủ Nhật' },
  { when: 'lunar', days: 'Ngày rằm, mùng một' },
] as const;

/** Fields are named "<when>-open" and "<when>-close". */
export function saveHours(db: Db, actor: Actor | null, raw: Record<string, unknown>) {
  const user = authorize(actor, 'menu.manage');
  const rows: OpeningRow[] = OPENING_ROWS.map(({ when, days }) => ({
    when,
    days,
    open: v.parse(time, raw[`${when}-open`]),
    close: v.parse(time, raw[`${when}-close`]),
  }));
  write(db, 'hours', rows);
  record(db, user, 'settings.hours', 'hours', { rows });
}
