import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const id = () => integer('id').primaryKey({ autoIncrement: true });
const timestamp = (name: string) => integer(name).notNull();
const flag = (name: string) => integer(name, { mode: 'boolean' }).notNull().default(false);

export const users = sqliteTable('users', {
  id: id(),
  email: text('email').notNull().unique(), // always stored lower-case
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['member', 'editor', 'manager', 'admin'] })
    .notNull()
    .default('member'),
  locked: flag('locked'),
  sample: flag('sample'),
  createdAt: timestamp('created_at'),
});

export const sessions = sqliteTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at'),
});

export const resetTokens = sqliteTable('reset_tokens', {
  tokenHash: text('token_hash').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at'),
});

export const posts = sqliteTable(
  'posts',
  {
    id: id(),
    category: text('category').notNull(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    body: text('body').notNull().default(''),
    status: text('status', { enum: ['draft', 'pending', 'published', 'rejected', 'hidden'] })
      .notNull()
      .default('draft'),
    rejectReason: text('reject_reason').notNull().default(''),
    authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
    date: text('date').notNull(), // YYYY-MM-DD shown to readers
    pinned: flag('pinned'),
    image: text('image'), // bundled media id, or "u:<upload file name>"
    youtubeId: text('youtube_id'),
    // khoa-tu
    registration: flag('registration'),
    capacity: integer('capacity'),
    courseStatus: text('course_status', { enum: ['open', 'closed', 'ended'] }),
    startDate: text('start_date'),
    endDate: text('end_date'),
    location: text('location'),
    // giang-phap
    speaker: text('speaker'),
    topic: text('topic'),
    // tu-thien
    gifts: integer('gifts'),
    // ram-le
    lunarDay: integer('lunar_day'),
    lunarMonth: integer('lunar_month'),
    // ram-le highlight
    featured: flag('featured'),
    // kinh
    sortOrder: integer('sort_order').notNull().default(0),
    sample: flag('sample'),
    createdAt: timestamp('created_at'),
    updatedAt: timestamp('updated_at'),
  },
  (table) => [
    uniqueIndex('posts_category_slug').on(table.category, table.slug),
    index('posts_listing').on(table.status, table.category, table.date),
  ],
);

export const menuItems = sqliteTable('menu_items', {
  id: id(),
  groupName: text('group_name').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  price: integer('price').notNull(),
  available: integer('available', { mode: 'boolean' }).notNull().default(true),
  image: text('image'),
  sortOrder: integer('sort_order').notNull().default(0),
  sample: flag('sample'),
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(), // JSON
});

const forumStatus = () =>
  text('status', { enum: ['pending', 'published', 'rejected', 'hidden'] }).notNull();

export const topics = sqliteTable(
  'topics',
  {
    id: id(),
    authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    status: forumStatus(),
    sample: flag('sample'),
    createdAt: timestamp('created_at'),
  },
  (table) => [index('topics_listing').on(table.status, table.createdAt)],
);

export const comments = sqliteTable(
  'comments',
  {
    id: id(),
    topicId: integer('topic_id')
      .notNull()
      .references(() => topics.id, { onDelete: 'cascade' }),
    authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    body: text('body').notNull(),
    status: forumStatus(),
    sample: flag('sample'),
    createdAt: timestamp('created_at'),
  },
  (table) => [index('comments_topic').on(table.topicId, table.createdAt)],
);

export const reports = sqliteTable(
  'reports',
  {
    id: id(),
    targetType: text('target_type', { enum: ['topic', 'comment'] }).notNull(),
    targetId: integer('target_id').notNull(),
    userId: integer('user_id').notNull(),
    createdAt: timestamp('created_at'),
  },
  (table) => [uniqueIndex('reports_once').on(table.targetType, table.targetId, table.userId)],
);

export const submissions = sqliteTable('submissions', {
  id: id(),
  kind: text('kind', { enum: ['contact', 'registration'] }).notNull(),
  postId: integer('post_id').references(() => posts.id, { onDelete: 'set null' }),
  subject: text('subject').notNull().default(''),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull().default(''),
  message: text('message').notNull().default(''),
  consentAt: timestamp('consent_at'),
  sample: flag('sample'),
  createdAt: timestamp('created_at'),
});

export const auditLog = sqliteTable('audit_log', {
  id: id(),
  actorId: integer('actor_id'),
  actorName: text('actor_name').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull(),
  diff: text('diff').notNull().default('{}'),
  ip: text('ip').notNull().default(''),
  createdAt: timestamp('created_at'),
});
