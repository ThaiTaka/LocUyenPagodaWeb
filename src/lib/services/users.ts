import { z } from 'astro/zod';
import { and, asc, eq, gt, lt, ne, sql } from 'drizzle-orm';
import { hashPassword, verifyPassword } from '../auth/password';
import { hashToken, newToken } from '../auth/tokens';
import { refund } from '../auth/rate-limit';
import type { Db } from '../db';
import { resetTokens, sessions, users } from '../db/schema';
import { authorize, limit, type Actor } from './actor';
import { record } from './audit';
import { DomainError } from './errors';
import * as v from './validation';

export const SESSION_MS = 14 * 24 * 60 * 60_000;
const RESET_MS = 60 * 60_000;
export const ASSIGNABLE_ROLES = ['member', 'editor', 'manager', 'admin'] as const;

export type User = typeof users.$inferSelect;

const WRONG_LOGIN = 'Email hoặc mật khẩu không đúng.';
// Verified when the email is unknown, so both cases take the same time.
let dummyHash: Promise<string> | undefined;

function createSession(db: Db, userId: number, now = Date.now()) {
  const token = newToken();
  db.delete(sessions).where(lt(sessions.expiresAt, now)).run();
  db.insert(sessions)
    .values({ tokenHash: hashToken(token), userId, expiresAt: now + SESSION_MS })
    .run();
  return token;
}

export function userForSession(db: Db, token: string, now = Date.now()): User | null {
  const row = db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .get();
  return row && !row.user.locked ? row.user : null;
}

export function logout(db: Db, token: string) {
  db.delete(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)))
    .run();
}

export async function register(db: Db, input: unknown, ip: string) {
  limit('register', ip);
  const data = v.parse(
    z.object({ name: v.text('tên hiển thị', 60, 2), email: v.email, password: v.password }),
    input,
  );
  const passwordHash = await hashPassword(data.password);
  if (db.select().from(users).where(eq(users.email, data.email)).get()) {
    throw new DomainError('Email này đã được dùng.', 409);
  }
  const user = db
    .insert(users)
    .values({ name: data.name, email: data.email, passwordHash, createdAt: Date.now() })
    .returning()
    .get();
  return { user, token: createSession(db, user.id) };
}

export async function login(db: Db, input: unknown, ip: string) {
  limit('login', ip);
  const data = v.parse(
    z.object({ email: v.email, password: z.string().min(1, WRONG_LOGIN).max(128, WRONG_LOGIN) }),
    input,
  );
  const user = db.select().from(users).where(eq(users.email, data.email)).get();
  const stored = user?.passwordHash ?? (await (dummyHash ??= hashPassword(newToken())));
  const valid = await verifyPassword(stored, data.password);
  if (!user || !valid) throw new DomainError(WRONG_LOGIN, 401);
  refund('login', ip);
  if (user.locked) throw new DomainError('Tài khoản đã bị khóa. Vui lòng liên hệ nhà chùa.', 403);
  return { user, token: createSession(db, user.id) };
}

/** Changes the password and signs every other device out. */
export async function changePassword(db: Db, actor: Actor | null, input: unknown) {
  if (!actor) throw new DomainError('Vui lòng đăng nhập.', 401);
  limit('login', `pw:${actor.id}`);
  const data = v.parse(z.object({ current: z.string().max(128), password: v.password }), input);
  const user = db.select().from(users).where(eq(users.id, actor.id)).get()!;
  if (!(await verifyPassword(user.passwordHash, data.current))) {
    throw new DomainError('Mật khẩu hiện tại không đúng.');
  }
  refund('login', `pw:${actor.id}`);
  const passwordHash = await hashPassword(data.password);
  db.update(users).set({ passwordHash }).where(eq(users.id, user.id)).run();
  db.delete(sessions).where(eq(sessions.userId, user.id)).run();
  record(db, actor, 'user.password', `user:${user.id}`);
  return createSession(db, user.id);
}

function issueResetToken(db: Db, userId: number, now = Date.now()) {
  const token = newToken();
  db.delete(resetTokens).where(eq(resetTokens.userId, userId)).run();
  db.insert(resetTokens)
    .values({ tokenHash: hashToken(token), userId, expiresAt: now + RESET_MS })
    .run();
  return token;
}

/** Returns a token only for an existing, unlocked account; callers must answer the same either way. */
export function requestReset(db: Db, input: unknown, ip: string) {
  limit('reset', ip);
  const data = v.parse(z.object({ email: v.email }), input);
  const user = db.select().from(users).where(eq(users.email, data.email)).get();
  if (!user || user.locked) return null;
  return { email: user.email, token: issueResetToken(db, user.id) };
}

/** For visitors without mail delivery: an admin hands the one-time link over in person. */
export function adminResetToken(db: Db, actor: Actor | null, userId: number) {
  const admin = authorize(actor, 'roles.manage');
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) throw new DomainError('Không tìm thấy tài khoản.', 404);
  record(db, admin, 'user.reset-link', `user:${user.id}`);
  return issueResetToken(db, user.id);
}

export async function resetPassword(db: Db, input: unknown, ip: string) {
  limit('reset', `use:${ip}`);
  const data = v.parse(z.object({ token: z.string().max(100), password: v.password }), input);
  const passwordHash = await hashPassword(data.password);
  // Delete-and-return makes the token single use even under concurrent requests.
  const row = db
    .delete(resetTokens)
    .where(eq(resetTokens.tokenHash, hashToken(data.token)))
    .returning()
    .get();
  if (!row || row.expiresAt < Date.now()) {
    throw new DomainError('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
  }
  db.update(users).set({ passwordHash }).where(eq(users.id, row.userId)).run();
  db.delete(sessions).where(eq(sessions.userId, row.userId)).run();
}

export function listUsers(db: Db, actor: Actor | null, query = '') {
  authorize(actor, 'roles.manage');
  const term = `%${query.trim()}%`;
  return db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      locked: users.locked,
    })
    .from(users)
    .where(sql`fold(${users.name} || ' ' || ${users.email}) like fold(${term})`)
    .orderBy(asc(users.id))
    .limit(200)
    .all();
}

function otherUser(db: Db, actor: Actor, userId: number) {
  if (userId === actor.id) throw new DomainError('Không thể tự đổi quyền hoặc khóa chính mình.');
  const user = db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), ne(users.id, actor.id)))
    .get();
  if (!user) throw new DomainError('Không tìm thấy tài khoản.', 404);
  return user;
}

export function setRole(db: Db, actor: Actor | null, userId: number, role: unknown) {
  const admin = authorize(actor, 'roles.manage');
  const next = v.parse(z.enum(ASSIGNABLE_ROLES), role);
  const user = otherUser(db, admin, userId);
  db.update(users).set({ role: next }).where(eq(users.id, user.id)).run();
  record(db, admin, 'user.role', `user:${user.id}`, { from: user.role, to: next });
}

export function setLocked(db: Db, actor: Actor | null, userId: number, locked: boolean) {
  const admin = authorize(actor, 'users.lock');
  const user = otherUser(db, admin, userId);
  db.update(users).set({ locked }).where(eq(users.id, user.id)).run();
  if (locked) db.delete(sessions).where(eq(sessions.userId, user.id)).run();
  record(db, admin, locked ? 'user.lock' : 'user.unlock', `user:${user.id}`);
}
