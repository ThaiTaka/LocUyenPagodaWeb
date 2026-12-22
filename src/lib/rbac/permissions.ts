export const ROLES = ['guest', 'member', 'editor', 'manager', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  guest: 'Khách vãng lai',
  member: 'Phật tử thành viên',
  editor: 'Biên tập viên',
  manager: 'Ban quản lý',
  admin: 'Admin',
};

// Lowest role holding each permission; higher roles inherit (admin > manager > editor > member > guest).
const MINIMUM_ROLE = {
  'content.view': 'guest',
  'forms.submit': 'guest',
  'forum.create': 'member',
  'forum.comment': 'member',
  'forum.report': 'member',
  'post.draft': 'editor',
  'post.submit': 'editor',
  'post.publish': 'manager',
  'post.hide': 'manager',
  'forum.moderate': 'manager',
  'menu.manage': 'manager',
  'export.lists': 'manager',
  'settings.manage': 'admin',
  'roles.manage': 'admin',
  'users.lock': 'admin',
  'audit.view': 'admin',
} as const satisfies Record<string, Role>;

export type Permission = keyof typeof MINIMUM_ROLE;
export const PERMISSIONS = Object.keys(MINIMUM_ROLE) as Permission[];

export const can = (role: Role, permission: Permission): boolean =>
  ROLES.indexOf(role) >= ROLES.indexOf(MINIMUM_ROLE[permission]);
