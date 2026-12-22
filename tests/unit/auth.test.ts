import { beforeEach, describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { resetLimits } from '@/lib/auth/rate-limit';
import { hashToken } from '@/lib/auth/tokens';
import { sessions, users } from '@/lib/db/schema';
import {
  adminResetToken,
  changePassword,
  login,
  logout,
  register,
  requestReset,
  resetPassword,
  SESSION_MS,
  setLocked,
  setRole,
  userForSession,
} from '@/lib/services/users';
import { actor, memoryDb } from './helpers';

const account = { name: 'Diệu Hòa', email: 'Hoa@Example.test', password: 'mat-khau-dai' };
const credentials = { email: 'hoa@example.test', password: 'mat-khau-dai' };

beforeEach(resetLimits);

describe('password hashing', () => {
  it('salts every hash and never stores the password', async () => {
    const [a, b] = await Promise.all([hashPassword('bi-mat-123'), hashPassword('bi-mat-123')]);
    expect(a).not.toBe(b);
    expect(a).toMatch(/^\$argon2id\$/);
    expect(a).not.toContain('bi-mat-123');
    expect(await verifyPassword(a, 'bi-mat-123')).toBe(true);
    expect(await verifyPassword(a, 'sai-mat-khau')).toBe(false);
    expect(await verifyPassword('not-a-hash', 'x')).toBe(false);
  });
});

describe('accounts and sessions', () => {
  it('registers a member, lower-cases the email and rejects duplicates', async () => {
    const db = memoryDb();
    const { user, token } = await register(db, { ...account, role: 'admin' }, '1.1.1.1');
    expect(user.role).toBe('member'); // a role sent by the client is ignored
    expect(user.email).toBe('hoa@example.test');
    expect(userForSession(db, token)?.id).toBe(user.id);
    await expect(register(db, account, '1.1.1.1')).rejects.toThrow(/đã được dùng/);
    await expect(register(db, { ...account, password: 'ngan' }, '2.2.2.2')).rejects.toThrow(/8/);
  });

  it('stores only token hashes, expires sessions and destroys them on logout', async () => {
    const db = memoryDb();
    const { token } = await register(db, account, '1.1.1.1');
    expect(db.select().from(sessions).get()!.tokenHash).toBe(hashToken(token));
    expect(userForSession(db, token, Date.now() + SESSION_MS + 1000)).toBeNull();
    logout(db, token);
    expect(userForSession(db, token)).toBeNull();
  });

  it('answers the same for a wrong password and an unknown email', async () => {
    const db = memoryDb();
    await register(db, account, '1.1.1.1');
    const wrong = login(db, { ...credentials, password: 'sai' }, '1.1.1.1');
    const unknown = login(db, { email: 'ai@example.test', password: 'sai' }, '1.1.1.1');
    await expect(wrong).rejects.toThrow('Email hoặc mật khẩu không đúng.');
    await expect(unknown).rejects.toThrow('Email hoặc mật khẩu không đúng.');
  });

  it('blocks the sixth login attempt from one address', async () => {
    const db = memoryDb();
    await register(db, account, '1.1.1.1');
    for (let i = 0; i < 5; i++) {
      await expect(login(db, { ...credentials, password: 'sai' }, '9.9.9.9')).rejects.toThrow();
    }
    await expect(login(db, credentials, '9.9.9.9')).rejects.toMatchObject({ status: 429 });
    await expect(login(db, credentials, '8.8.8.8')).resolves.toBeDefined();
  });

  it('does not count successful sign-ins against the limit', async () => {
    const db = memoryDb();
    await register(db, account, '1.1.1.1');
    for (let i = 0; i < 8; i++) await login(db, credentials, '7.7.7.7');
  });

  it('changing the password signs out other devices', async () => {
    const db = memoryDb();
    const { user, token } = await register(db, account, '1.1.1.1');
    const me = { id: user.id, name: user.name, role: 'member' as const, ip: '' };
    await expect(
      changePassword(db, me, { current: 'sai', password: 'mat-khau-moi-1' }),
    ).rejects.toThrow(/hiện tại/);
    const fresh = await changePassword(db, me, {
      current: credentials.password,
      password: 'mat-khau-moi-1',
    });
    expect(userForSession(db, token)).toBeNull();
    expect(userForSession(db, fresh)?.id).toBe(user.id);
  });

  it('reset links work once and only for existing accounts', async () => {
    const db = memoryDb();
    const { token: session } = await register(db, account, '1.1.1.1');
    expect(requestReset(db, { email: 'ai@example.test' }, '1.1.1.1')).toBeNull();
    const { token } = requestReset(db, { email: account.email }, '1.1.1.1')!;
    await resetPassword(db, { token, password: 'mat-khau-moi-2' }, '1.1.1.1');
    expect(userForSession(db, session)).toBeNull();
    await expect(
      resetPassword(db, { token, password: 'mat-khau-moi-3' }, '1.1.1.1'),
    ).rejects.toThrow(/không hợp lệ/);
    await expect(
      login(db, { ...credentials, password: 'mat-khau-moi-2' }, '1.1.1.1'),
    ).resolves.toBeDefined();
  });

  it('only an admin changes roles, locks accounts or issues reset links', async () => {
    const db = memoryDb();
    const admin = actor(db, 'admin');
    const manager = actor(db, 'manager');
    const { user, token } = await register(db, account, '1.1.1.1');
    expect(() => setRole(db, manager, user.id, 'editor')).toThrow(/quyền/);
    expect(() => setLocked(db, null, user.id, true)).toThrow(/đăng nhập/);
    expect(() => adminResetToken(db, manager, user.id)).toThrow(/quyền/);
    expect(() => setRole(db, admin, user.id, 'owner')).toThrow();
    expect(() => setRole(db, admin, admin.id, 'member')).toThrow(/chính mình/);
    setRole(db, admin, user.id, 'editor');
    expect(userForSession(db, token)?.role).toBe('editor'); // effective at once
    setLocked(db, admin, user.id, true);
    expect(userForSession(db, token)).toBeNull();
    await expect(login(db, credentials, '3.3.3.3')).rejects.toThrow(/khóa/);
    expect(db.select().from(users).all()).toHaveLength(3);
  });
});
