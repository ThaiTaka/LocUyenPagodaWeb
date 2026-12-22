import { z } from 'astro/zod';
import { and, asc, desc, eq, or, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { comments, reports, topics } from '../db/schema';
import { env } from '../env';
import { can } from '../rbac/permissions';
import { authorize, limit, type Actor } from './actor';
import { record } from './audit';
import { DomainError } from './errors';
import * as v from './validation';

export const REPORT_HIDE_THRESHOLD = 3;
export const TOPIC_PAGE_SIZE = 15;

export type Topic = typeof topics.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type Target = 'topic' | 'comment';
export type ForumStatus = Topic['status'];

const title = v.text('tiêu đề', 150, 5);
const body = v.text('nội dung', 4000, 2);
const tableOf = (target: Target) => (target === 'topic' ? topics : comments);
const initialStatus = (actor: Actor): ForumStatus =>
  !env.forumPremoderation || can(actor.role, 'forum.moderate') ? 'published' : 'pending';

/** Published entries are public, authors also see their own, moderators see all. */
function visible(table: typeof topics | typeof comments, actor: Actor | null) {
  if (actor && can(actor.role, 'forum.moderate')) return undefined;
  const published = eq(table.status, 'published');
  return actor ? or(published, eq(table.authorId, actor.id)) : published;
}

function find(db: Db, target: Target, id: number) {
  const table = tableOf(target);
  const row = db.select().from(table).where(eq(table.id, id)).get();
  if (!row) throw new DomainError('Không tìm thấy nội dung này.', 404);
  return row;
}

export function listTopics(
  db: Db,
  actor: Actor | null,
  { query = '', page = 1, mine = false } = {},
) {
  const term = `%${query.trim().slice(0, 100)}%`;
  const condition = and(
    visible(topics, actor),
    mine && actor ? eq(topics.authorId, actor.id) : undefined,
    query.trim()
      ? sql`fold(${topics.title} || ' ' || ${topics.body}) like fold(${term})`
      : undefined,
  );
  const total = db
    .select({ n: sql<number>`count(*)` })
    .from(topics)
    .where(condition)
    .get()!.n;
  const rows = db
    .select({
      topic: topics,
      replies: sql<number>`(select count(*) from comments c where c.topic_id = topics.id and c.status = 'published')`,
    })
    .from(topics)
    .where(condition)
    .orderBy(desc(topics.createdAt), desc(topics.id))
    .limit(TOPIC_PAGE_SIZE)
    .offset((page - 1) * TOPIC_PAGE_SIZE)
    .all();
  return { rows, pages: Math.max(1, Math.ceil(total / TOPIC_PAGE_SIZE)) };
}

export function getTopic(db: Db, actor: Actor | null, id: number) {
  const topic = db
    .select()
    .from(topics)
    .where(and(eq(topics.id, id), visible(topics, actor)))
    .get();
  if (!topic) return null;
  const replies = db
    .select()
    .from(comments)
    .where(and(eq(comments.topicId, id), visible(comments, actor)))
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .all();
  return { topic, replies };
}

export function createTopic(db: Db, actor: Actor | null, input: unknown) {
  const user = authorize(actor, 'forum.create');
  const data = v.parse(z.object({ title, body }), input);
  limit('forum', String(user.id));
  const topic = db
    .insert(topics)
    .values({
      ...data,
      authorId: user.id,
      authorName: user.name,
      status: initialStatus(user),
      createdAt: Date.now(),
    })
    .returning()
    .get();
  record(db, user, 'topic.create', `topic:${topic.id}`);
  return topic;
}

export function createComment(db: Db, actor: Actor | null, topicId: number, input: unknown) {
  const user = authorize(actor, 'forum.comment');
  const data = v.parse(z.object({ body }), input);
  const topic = find(db, 'topic', topicId);
  if (topic.status !== 'published') throw new DomainError('Chủ đề chưa được duyệt.', 409);
  limit('forum', String(user.id));
  const comment = db
    .insert(comments)
    .values({
      ...data,
      topicId,
      authorId: user.id,
      authorName: user.name,
      status: initialStatus(user),
      createdAt: Date.now(),
    })
    .returning()
    .get();
  record(db, user, 'comment.create', `comment:${comment.id}`);
  return comment;
}

/** Authors may change their own entry; it goes back to the queue. */
export function editOwn(db: Db, actor: Actor | null, target: Target, id: number, input: unknown) {
  const user = authorize(actor, 'forum.create');
  const entry = find(db, target, id);
  if (entry.authorId !== user.id) throw new DomainError('Chỉ sửa được bài của mình.', 403);
  // A hidden or refused entry must not return to the queue by editing it.
  if (entry.status !== 'pending' && entry.status !== 'published') {
    throw new DomainError('Nội dung đã bị ẩn hoặc từ chối nên không sửa được.', 409);
  }
  limit('forum', String(user.id));
  const status = initialStatus(user);
  if (target === 'topic') {
    const data = v.parse(z.object({ title, body }), input);
    db.update(topics)
      .set({ ...data, status })
      .where(eq(topics.id, id))
      .run();
  } else {
    const data = v.parse(z.object({ body }), input);
    db.update(comments)
      .set({ ...data, status })
      .where(eq(comments.id, id))
      .run();
  }
  record(db, user, `${target}.update`, `${target}:${id}`);
}

export function removeEntry(db: Db, actor: Actor | null, target: Target, id: number) {
  const user = authorize(actor, 'forum.create');
  const entry = find(db, target, id);
  if (entry.authorId !== user.id && !can(user.role, 'forum.moderate')) {
    throw new DomainError('Chỉ xóa được bài của mình.', 403);
  }
  db.transaction((tx) => {
    if (target === 'topic') {
      tx.run(sql`delete from reports where target_type = 'comment' and target_id in
        (select id from comments where topic_id = ${id})`);
    }
    tx.delete(reports)
      .where(and(eq(reports.targetType, target), eq(reports.targetId, id)))
      .run();
    tx.delete(tableOf(target))
      .where(eq(tableOf(target).id, id))
      .run();
  });
  record(db, user, `${target}.delete`, `${target}:${id}`);
}

export function report(db: Db, actor: Actor | null, target: Target, id: number) {
  const user = authorize(actor, 'forum.report');
  const entry = find(db, target, id);
  if (entry.status !== 'published') throw new DomainError('Nội dung này không công khai.', 409);
  if (entry.authorId === user.id) throw new DomainError('Không thể báo cáo bài của mình.');
  limit('forum', String(user.id));
  const added = db
    .insert(reports)
    .values({ targetType: target, targetId: id, userId: user.id, createdAt: Date.now() })
    .onConflictDoNothing()
    .run();
  if (added.changes === 0) throw new DomainError('Bạn đã báo cáo mục này.', 409);
  const count = db
    .select({ n: sql<number>`count(*)` })
    .from(reports)
    .where(and(eq(reports.targetType, target), eq(reports.targetId, id)))
    .get()!.n;
  if (count >= REPORT_HIDE_THRESHOLD) {
    const table = tableOf(target);
    db.update(table).set({ status: 'hidden' }).where(eq(table.id, id)).run();
  }
  record(db, user, `${target}.report`, `${target}:${id}`);
}

export function moderate(
  db: Db,
  actor: Actor | null,
  target: Target,
  id: number,
  status: 'published' | 'rejected' | 'hidden',
) {
  const user = authorize(actor, 'forum.moderate');
  const entry = find(db, target, id);
  const table = tableOf(target);
  db.update(table).set({ status }).where(eq(table.id, id)).run();
  // Approving clears earlier reports, so one new report cannot hide it again.
  if (status === 'published') {
    db.delete(reports)
      .where(and(eq(reports.targetType, target), eq(reports.targetId, id)))
      .run();
  }
  record(db, user, `${target}.moderate`, `${target}:${id}`, { status: [entry.status, status] });
}

const reportCount = (target: Target, idColumn: string) =>
  sql<number>`(select count(*) from reports r where r.target_type = ${target} and r.target_id = ${sql.raw(idColumn)})`;

/** Everything waiting for a moderator: pending entries and anything with reports. */
export function moderationQueue(db: Db, actor: Actor | null) {
  authorize(actor, 'forum.moderate');
  const topicReports = reportCount('topic', 'topics.id');
  const commentReports = reportCount('comment', 'comments.id');
  return {
    topics: db
      .select({ entry: topics, reports: topicReports })
      .from(topics)
      .where(
        sql`${topics.status} = 'pending' or (${topics.status} != 'rejected' and ${topicReports} > 0)`,
      )
      .orderBy(asc(topics.createdAt))
      .limit(100)
      .all(),
    comments: db
      .select({ entry: comments, reports: commentReports })
      .from(comments)
      .where(
        sql`${comments.status} = 'pending' or (${comments.status} != 'rejected' and ${commentReports} > 0)`,
      )
      .orderBy(asc(comments.createdAt))
      .limit(100)
      .all(),
  };
}
