import { fileURLToPath } from 'node:url';
import { createDb, type Db } from '@/lib/db';
import { users } from '@/lib/db/schema';
import type { Actor } from '@/lib/services/actor';

export const migrations = fileURLToPath(new URL('../../drizzle', import.meta.url));
export const memoryDb = () => createDb(':memory:', migrations);

let serial = 0;
export function actor(db: Db, role: Actor['role'], name: string = role): Actor {
  const user = db
    .insert(users)
    .values({
      name,
      email: `${role}-${++serial}@example.test`,
      passwordHash: 'unused',
      role,
      createdAt: Date.now(),
    })
    .returning()
    .get();
  return { id: user.id, name, role, ip: '127.0.0.1' };
}

export const postFields = (override: Record<string, string> = {}) => ({
  category: 'tin-tuc',
  title: 'Công quả cuối tuần',
  summary: 'Tóm tắt',
  body: 'Nội dung',
  date: '2026-12-22',
  ...override,
});
