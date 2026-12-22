import { z } from 'astro/zod';
import { and, asc, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { CATEGORY_IDS, type CategoryId } from '../categories';
import type { Db } from '../db';
import { posts } from '../db/schema';
import { MEDIA_IDS } from '../content/schemas';
import { can } from '../rbac/permissions';
import { slugify } from '../text';
import { authorize, type Actor } from './actor';
import { record } from './audit';
import { DomainError } from './errors';
import { UPLOAD_NAME } from './uploads';
import * as v from './validation';

export type Post = typeof posts.$inferSelect;
export type PostStatus = Post['status'];
export const PAGE_SIZE = 12;

/** Accepts a YouTube URL or an 11-character id. */
export function youtubeId(value: string): string | null {
  const input = value.trim();
  if (!input) return null;
  const match = input.match(
    /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))?([\w-]{11})(?:[?&#].*)?$/,
  );
  if (!match) throw new DomainError('Liên kết YouTube không hợp lệ.');
  return match[1]!;
}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Nội dung dài quá ${max} ký tự.`)
    .optional()
    .transform((value) => value || null);

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ.');
const optionalDate = z
  .union([date, z.literal('')])
  .optional()
  .transform((value) => value || null);

const optionalInt = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : null))
    .refine(
      (value) => value === null || (Number.isInteger(value) && value >= min && value <= max),
      `${label} phải từ ${min} đến ${max}.`,
    );

const checkbox = z
  .string()
  .optional()
  .transform((value) => value === 'on');

export const postInput = z.object({
  category: z.enum(CATEGORY_IDS),
  title: v.text('tiêu đề', 150),
  summary: v.text('tóm tắt', 300),
  body: z.string().max(50_000, 'Nội dung quá dài.').default(''),
  date,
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
  youtube: z.string().max(200).default(''),
  pinned: checkbox,
  registration: checkbox,
  capacity: optionalInt('Sức chứa', 1, 10_000),
  courseStatus: z
    .enum(['open', 'closed', 'ended', ''])
    .optional()
    .transform((value) => value || null),
  startDate: optionalDate,
  endDate: optionalDate,
  location: optional(150),
  speaker: optional(100),
  topic: optional(100),
  gifts: optionalInt('Số phần quà', 1, 1_000_000),
  lunarDay: optionalInt('Ngày âm lịch', 1, 30),
  lunarMonth: optionalInt('Tháng âm lịch', 1, 12),
  featured: checkbox,
  sortOrder: optionalInt('Thứ tự', 0, 1000),
});

function values(input: unknown) {
  const { youtube, sortOrder, ...data } = v.parse(postInput, input);
  if (data.category === 'ram-le' && !(data.lunarDay && data.lunarMonth)) {
    throw new DomainError('Ngày lễ cần ngày và tháng âm lịch.');
  }
  return { ...data, youtubeId: youtubeId(youtube), sortOrder: sortOrder ?? 0 };
}

function freeSlug(db: Db, category: string, title: string) {
  const base = slugify(title);
  for (let i = 1; ; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const taken = db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.category, category), eq(posts.slug, slug)))
      .get();
    if (!taken) return slug;
  }
}

function find(db: Db, id: number): Post {
  const post = db.select().from(posts).where(eq(posts.id, id)).get();
  if (!post) throw new DomainError('Không tìm thấy bài viết.', 404);
  return post;
}

/** Managers edit anything; editors only their own drafts and returned posts. */
export function canEdit(actor: Actor, post: Post) {
  if (can(actor.role, 'post.publish')) return true;
  return post.authorId === actor.id && (post.status === 'draft' || post.status === 'rejected');
}

export function getForEdit(db: Db, actor: Actor | null, id: number) {
  const user = authorize(actor, 'post.draft');
  const post = find(db, id);
  if (post.authorId !== user.id && !can(user.role, 'post.publish')) {
    throw new DomainError('Bạn chỉ xem được bài của mình.', 403);
  }
  return post;
}

export function createPost(db: Db, actor: Actor | null, input: unknown) {
  const user = authorize(actor, 'post.draft');
  const data = values(input);
  const now = Date.now();
  const post = db
    .insert(posts)
    .values({
      ...data,
      slug: freeSlug(db, data.category, data.title),
      authorId: user.id,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();
  record(db, user, 'post.create', `post:${post.id}`, { title: post.title });
  return post;
}

export function updatePost(db: Db, actor: Actor | null, id: number, input: unknown) {
  const user = authorize(actor, 'post.draft');
  const before = find(db, id);
  if (!canEdit(user, before)) throw new DomainError('Bài này không còn sửa được.', 403);
  const data = values(input);
  const slug =
    data.category === before.category ? before.slug : freeSlug(db, data.category, data.title);
  db.update(posts)
    .set({ ...data, slug, updatedAt: Date.now() })
    .where(eq(posts.id, id))
    .run();
  const changed = Object.fromEntries(
    Object.entries(data)
      .filter(([key, value]) => before[key as keyof Post] !== value)
      .map(([key, value]) =>
        key === 'body' ? [key, 'changed'] : [key, [before[key as keyof Post], value]],
      ),
  );
  record(db, user, 'post.update', `post:${id}`, changed);
}

export const POST_ACTIONS = ['submit', 'publish', 'reject', 'hide'] as const;
export type PostAction = (typeof POST_ACTIONS)[number];

const TRANSITIONS: Record<PostAction, { from: PostStatus[]; to: PostStatus }> = {
  submit: { from: ['draft', 'rejected'], to: 'pending' },
  publish: { from: ['draft', 'pending', 'hidden'], to: 'published' },
  reject: { from: ['pending'], to: 'rejected' },
  hide: { from: ['published'], to: 'hidden' },
};

/** Which workflow buttons this person gets for this post. */
export function allowedActions(actor: Actor, post: Post): PostAction[] {
  const manager = can(actor.role, 'post.publish');
  return POST_ACTIONS.filter((action) => {
    if (!TRANSITIONS[action].from.includes(post.status)) return false;
    if (action === 'submit') return post.authorId === actor.id && can(actor.role, 'post.submit');
    // A manager publishes a draft of their own directly; other people's drafts stay private.
    if (action === 'publish' && post.status === 'draft' && post.authorId !== actor.id) return false;
    return manager;
  });
}

export function transition(
  db: Db,
  actor: Actor | null,
  id: number,
  action: PostAction,
  reason = '',
) {
  const permission =
    action === 'submit' ? 'post.submit' : action === 'hide' ? 'post.hide' : 'post.publish';
  const user = authorize(actor, permission);
  const post = find(db, id);
  if (!allowedActions(user, post).includes(action)) {
    throw new DomainError('Trạng thái bài không cho phép thao tác này.', 409);
  }
  const rejectReason = action === 'reject' ? v.parse(v.text('lý do', 300), reason) : '';
  const to = TRANSITIONS[action].to;
  db.update(posts)
    .set({ status: to, rejectReason, updatedAt: Date.now() })
    .where(eq(posts.id, id))
    .run();
  record(db, user, `post.${action}`, `post:${id}`, {
    status: [post.status, to],
    ...(rejectReason && { reason: rejectReason }),
  });
}

export function deletePost(db: Db, actor: Actor | null, id: number) {
  const user = authorize(actor, 'post.draft');
  const post = find(db, id);
  const own = post.authorId === user.id && (post.status === 'draft' || post.status === 'rejected');
  if (!own && !can(user.role, 'post.publish')) {
    throw new DomainError('Bạn không được xóa bài này.', 403);
  }
  db.delete(posts).where(eq(posts.id, id)).run();
  record(db, user, 'post.delete', `post:${id}`, { title: post.title });
}

/** The editorial list: managers see everyone's submitted work, editors their own. */
export function listForStaff(
  db: Db,
  actor: Actor | null,
  filter: { category?: string; status?: string; page?: number } = {},
) {
  const user = authorize(actor, 'post.draft');
  const where: (SQL | undefined)[] = [
    can(user.role, 'post.publish')
      ? sql`(${posts.status} != 'draft' or ${posts.authorId} = ${user.id})`
      : eq(posts.authorId, user.id),
    filter.category ? eq(posts.category, filter.category) : undefined,
    filter.status ? eq(posts.status, filter.status as PostStatus) : undefined,
  ];
  const condition = and(...where);
  const total = db
    .select({ n: sql<number>`count(*)` })
    .from(posts)
    .where(condition)
    .get()!.n;
  const rows = db
    .select()
    .from(posts)
    .where(condition)
    .orderBy(desc(posts.updatedAt), desc(posts.id))
    .limit(30)
    .offset(((filter.page ?? 1) - 1) * 30)
    .all();
  return { rows, total, pages: Math.max(1, Math.ceil(total / 30)) };
}

// ---- Public reads: published posts only ----

const published = eq(posts.status, 'published');
const newestFirst = [desc(posts.pinned), desc(posts.date), desc(posts.id)];

export function listPublished(
  db: Db,
  category: CategoryId,
  { query = '', page = 1, size = PAGE_SIZE } = {},
) {
  const term = `%${query.trim().slice(0, 100)}%`;
  const condition = and(
    published,
    eq(posts.category, category),
    query.trim()
      ? sql`fold(${posts.title} || ' ' || ${posts.summary}) like fold(${term})`
      : undefined,
  );
  const total = db
    .select({ n: sql<number>`count(*)` })
    .from(posts)
    .where(condition)
    .get()!.n;
  const rows = db
    .select()
    .from(posts)
    .where(condition)
    .orderBy(...newestFirst)
    .limit(size)
    .offset((page - 1) * size)
    .all();
  return { rows, pages: Math.max(1, Math.ceil(total / size)) };
}

export const latestPublished = (db: Db, categories: CategoryId[], size: number) =>
  db
    .select()
    .from(posts)
    .where(and(published, inArray(posts.category, categories)))
    .orderBy(desc(posts.date), desc(posts.id))
    .limit(size)
    .all();

/** Every published entry of a small, fixed-order category (kinh, ram-le, thong-tin). */
export const allPublished = (db: Db, category: CategoryId) =>
  db
    .select()
    .from(posts)
    .where(and(published, eq(posts.category, category)))
    .orderBy(asc(posts.sortOrder), asc(posts.lunarMonth), asc(posts.lunarDay), asc(posts.id))
    .all();

export const getPublished = (db: Db, category: string, slug: string) =>
  db
    .select()
    .from(posts)
    .where(and(published, eq(posts.category, category), eq(posts.slug, slug)))
    .get();

export function search(db: Db, query: string, size = 30): Post[] {
  const terms = query.trim().slice(0, 100).split(/\s+/).filter(Boolean).slice(0, 8);
  if (terms.length === 0) return [];
  // Every term is quoted, so FTS operators typed by a visitor stay literal.
  const match = terms.map((term) => `"${term.replaceAll('"', '""')}"*`).join(' ');
  const hits = db.all<{ id: number }>(sql`
    select p.id as id from posts_fts
    join posts p on p.id = posts_fts.rowid
    where posts_fts match ${match} and p.status = 'published'
    order by rank limit ${size}
  `);
  const ids = hits.map((hit) => hit.id);
  if (ids.length === 0) return [];
  const rows = db.select().from(posts).where(inArray(posts.id, ids)).all();
  return ids.map((id) => rows.find((row) => row.id === id)!);
}
