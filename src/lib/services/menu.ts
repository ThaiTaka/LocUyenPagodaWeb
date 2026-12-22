import { z } from 'astro/zod';
import { asc, eq } from 'drizzle-orm';
import { MEDIA_IDS } from '../content/schemas';
import type { Db } from '../db';
import { menuItems } from '../db/schema';
import { authorize, type Actor } from './actor';
import { record } from './audit';
import { DomainError } from './errors';
import { UPLOAD_NAME } from './uploads';
import * as v from './validation';

export type MenuItem = typeof menuItems.$inferSelect;

const item = z.object({
  groupName: v.text('nhóm món', 60),
  name: v.text('tên món', 100),
  description: z.string().trim().max(200, 'Mô tả dài quá 200 ký tự.').default(''),
  price: z.coerce
    .number()
    .int('Giá phải là số nguyên.')
    .min(1000, 'Giá tối thiểu 1.000đ.')
    .max(10_000_000, 'Giá quá lớn.'),
  available: z
    .string()
    .optional()
    .transform((value) => value === 'on'),
  image: z
    .string()
    .optional()
    .transform((value) => value || null)
    .refine(
      (value) =>
        value === null ||
        (MEDIA_IDS as readonly string[]).includes(value) ||
        (value.startsWith('u:') && UPLOAD_NAME.test(value.slice(2))),
      'Ảnh không hợp lệ.',
    ),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
});

export function listMenu(db: Db) {
  const rows = db
    .select()
    .from(menuItems)
    .orderBy(asc(menuItems.sortOrder), asc(menuItems.id))
    .all();
  const groups = new Map<string, MenuItem[]>();
  for (const row of rows) {
    groups.set(row.groupName, [...(groups.get(row.groupName) ?? []), row]);
  }
  return [...groups].map(([name, items]) => ({ name, items }));
}

export function saveMenuItem(db: Db, actor: Actor | null, id: number | null, raw: unknown) {
  const user = authorize(actor, 'menu.manage');
  const data = v.parse(item, raw);
  if (id === null) {
    const created = db.insert(menuItems).values(data).returning().get();
    record(db, user, 'menu.create', `menu:${created.id}`, { name: data.name, price: data.price });
    return;
  }
  const before = db.select().from(menuItems).where(eq(menuItems.id, id)).get();
  if (!before) throw new DomainError('Không tìm thấy món này.', 404);
  db.update(menuItems)
    .set({ ...data, sample: false })
    .where(eq(menuItems.id, id))
    .run();
  record(db, user, 'menu.update', `menu:${id}`, {
    price: [before.price, data.price],
    available: [before.available, data.available],
  });
}

export function setAvailability(db: Db, actor: Actor | null, id: number, available: boolean) {
  const user = authorize(actor, 'menu.manage');
  db.update(menuItems).set({ available }).where(eq(menuItems.id, id)).run();
  record(db, user, 'menu.availability', `menu:${id}`, { available });
}

export function deleteMenuItem(db: Db, actor: Actor | null, id: number) {
  const user = authorize(actor, 'menu.manage');
  db.delete(menuItems).where(eq(menuItems.id, id)).run();
  record(db, user, 'menu.delete', `menu:${id}`);
}
