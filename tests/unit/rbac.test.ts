// Every guarded operation, tried by all five roles: the server refuses, not the UI.
import { beforeEach, describe, expect, it } from 'vitest';
import { resetLimits } from '@/lib/auth/rate-limit';
import { ROLES, type Role } from '@/lib/rbac/permissions';
import { allowed } from '@/lib/rbac/guards';
import type { Actor } from '@/lib/services/actor';
import { listAudit } from '@/lib/services/audit';
import { createTopic, moderationQueue } from '@/lib/services/forum';
import { saveMenuItem } from '@/lib/services/menu';
import { createPost } from '@/lib/services/posts';
import { saveHours, saveSite } from '@/lib/services/settings';
import { exportCsv, listSubmissions } from '@/lib/services/submissions';
import { listUsers } from '@/lib/services/users';
import { actor, memoryDb, postFields } from './helpers';

const db = memoryDb();
const people = Object.fromEntries(
  ROLES.map((role) => [role, role === 'guest' ? null : actor(db, role)]),
) as Record<Role, Actor | null>;

const site = {
  name: 'Chùa',
  tagline: 't',
  greeting: 'g',
  responsible: 'r',
  address: 'a',
  phone: '0905121907',
  email: 'a@example.test',
};
const hours = Object.fromEntries(
  ['weekday', 'weekend', 'lunar'].flatMap((when) => [
    [`${when}-open`, '08:00'],
    [`${when}-close`, '18:00'],
  ]),
);

const operations: [string, Role, (who: Actor | null) => unknown][] = [
  ['create topic', 'member', (who) => createTopic(db, who, { title: 'Chủ đề', body: 'Nội dung' })],
  ['draft a post', 'editor', (who) => createPost(db, who, postFields())],
  ['moderation queue', 'manager', (who) => moderationQueue(db, who)],
  [
    'edit menu',
    'manager',
    (who) => saveMenuItem(db, who, null, { groupName: 'Món', name: 'Cơm', price: '30000' }),
  ],
  ['opening hours', 'manager', (who) => saveHours(db, who, hours)],
  ['read registrations', 'manager', (who) => listSubmissions(db, who)],
  ['export CSV', 'manager', (who) => exportCsv(db, who)],
  ['site settings', 'admin', (who) => saveSite(db, who, site)],
  ['list accounts', 'admin', (who) => listUsers(db, who)],
  ['audit log', 'admin', (who) => listAudit(db, who)],
];

beforeEach(resetLimits);

describe.each(operations)('%s', (_name, minimum, run) => {
  it.each(ROLES)('as %s', (role) => {
    const permitted = ROLES.indexOf(role) >= ROLES.indexOf(minimum);
    if (permitted) expect(() => run(people[role])).not.toThrow();
    else expect(() => run(people[role])).toThrow(/quyền|đăng nhập/);
  });
});

describe('route guard', () => {
  it.each([
    ['guest', '/quan-tri', false],
    ['member', '/quan-tri', false],
    ['member', '/QUAN-TRI/', false],
    ['editor', '/quan-tri/bai-viet/moi', true],
    ['editor', '/quan-tri/dang-ky.csv', false],
    ['editor', '/quan-tri/quan-chay', false],
    ['manager', '/quan-tri/dang-ky.csv', true],
    ['manager', '/quan-tri/tai-khoan', false],
    ['manager', '/quan-tri/cau-hinh/', false],
    ['admin', '/quan-tri/nhat-ky', true],
    ['guest', '/dien-dan/tao-chu-de', false],
    ['guest', '/dien-dan', true],
    ['guest', '/', true],
  ] as const)('%s at %s -> %s', (role, path, expected) => {
    expect(allowed(role, path)).toBe(expected);
  });
});
