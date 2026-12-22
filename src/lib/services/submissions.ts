import { z } from 'astro/zod';
import { and, desc, eq, sql } from 'drizzle-orm';
import { toCsv } from '../csv';
import type { Db } from '../db';
import { posts, submissions } from '../db/schema';
import { formatDateTime } from '../time';
import { authorize, limit, type Actor } from './actor';
import { record } from './audit';
import { DomainError } from './errors';
import * as v from './validation';

export type Submission = typeof submissions.$inferSelect;
export type Kind = Submission['kind'];

const input = z.object({
  name: v.text('họ tên', 80, 2),
  phone: v.phone,
  email: z.union([v.email, z.literal('')]).default(''),
  message: z.string().trim().max(1000, 'Lời nhắn dài quá 1000 ký tự.').default(''),
  consent: z.literal('on', {
    errorMap: () => ({ message: 'Vui lòng đồng ý với chính sách dữ liệu cá nhân.' }),
  }),
  website: z.string().max(200).default(''),
});

export const seatsTaken = (db: Db, postId: number) =>
  db
    .select({ n: sql<number>`count(*)` })
    .from(submissions)
    .where(and(eq(submissions.postId, postId), eq(submissions.kind, 'registration')))
    .get()!.n;

/** Open to guests. Returns false when the honeypot caught a bot (answer as if it succeeded). */
export function createSubmission(
  db: Db,
  raw: unknown,
  ip: string,
  postId: number | null = null,
): boolean {
  limit('form', ip);
  const { website, name, phone, email, message } = v.parse(input, raw);
  const data = { name, phone, email, message };
  if (website) return false;
  const kind: Kind = postId === null ? 'contact' : 'registration';
  db.transaction((tx) => {
    let subject = '';
    if (postId !== null) {
      const course = tx.select().from(posts).where(eq(posts.id, postId)).get();
      if (
        !course ||
        course.status !== 'published' ||
        !course.registration ||
        course.courseStatus !== 'open'
      ) {
        throw new DomainError('Khóa tu này hiện không nhận đăng ký.', 409);
      }
      if (course.capacity !== null && seatsTaken(db, postId) >= course.capacity) {
        throw new DomainError('Khóa tu đã đủ số người đăng ký.', 409);
      }
      subject = course.title;
    }
    const now = Date.now();
    tx.insert(submissions)
      .values({ ...data, kind, postId, subject, consentAt: now, createdAt: now })
      .run();
  });
  return true;
}

export function listSubmissions(db: Db, actor: Actor | null, kind?: Kind) {
  authorize(actor, 'export.lists');
  return db
    .select()
    .from(submissions)
    .where(kind ? eq(submissions.kind, kind) : undefined)
    .orderBy(desc(submissions.createdAt), desc(submissions.id))
    .limit(5000)
    .all();
}

export function exportCsv(db: Db, actor: Actor | null, kind?: Kind) {
  const user = authorize(actor, 'export.lists');
  const rows = listSubmissions(db, user, kind);
  record(db, user, 'submissions.export', kind ?? 'all', { rows: rows.length });
  return toCsv(
    ['Loại', 'Khóa tu', 'Họ tên', 'Điện thoại', 'Email', 'Nội dung', 'Thời gian'],
    rows.map((row) => [
      row.kind === 'contact' ? 'Liên hệ' : 'Đăng ký',
      row.subject,
      row.name,
      row.phone,
      row.email,
      row.message,
      formatDateTime(row.createdAt),
    ]),
  );
}

/** Personal data is removable on request. */
export function deleteSubmission(db: Db, actor: Actor | null, id: number) {
  const user = authorize(actor, 'export.lists');
  db.delete(submissions).where(eq(submissions.id, id)).run();
  record(db, user, 'submission.delete', `submission:${id}`);
}
