import { describe, expect, it } from 'vitest';
import { can, PERMISSIONS, ROLES } from '@/lib/rbac/permissions';

describe('RBAC matrix', () => {
  it('higher roles inherit everything below', () => {
    for (let i = 1; i < ROLES.length; i++) {
      for (const permission of PERMISSIONS) {
        if (can(ROLES[i - 1]!, permission)) expect(can(ROLES[i]!, permission)).toBe(true);
      }
    }
  });

  it.each([
    ['guest', 'forms.submit', true],
    ['guest', 'forum.create', false],
    ['member', 'forum.report', true],
    ['member', 'post.draft', false],
    ['editor', 'post.submit', true],
    ['editor', 'post.publish', false],
    ['manager', 'menu.manage', true],
    ['manager', 'export.lists', true],
    ['manager', 'roles.manage', false],
    ['admin', 'roles.manage', true],
  ] as const)('%s / %s -> %s', (role, permission, allowed) => {
    expect(can(role, permission)).toBe(allowed);
  });
});
