import { can, type Permission, type Role } from './permissions';

// Coarse route guard applied by the middleware; services check permissions again.
// Longest prefix first.
export const GUARDS: [prefix: string, permission: Permission][] = [
  ['/quan-tri/bai-viet', 'post.draft'],
  ['/quan-tri/dien-dan', 'forum.moderate'],
  ['/quan-tri/quan-chay', 'menu.manage'],
  ['/quan-tri/dang-ky', 'export.lists'],
  ['/quan-tri/tai-khoan', 'roles.manage'],
  ['/quan-tri/cau-hinh', 'settings.manage'],
  ['/quan-tri/nhat-ky', 'audit.view'],
  ['/quan-tri', 'post.draft'],
  ['/dien-dan/tao-chu-de', 'forum.create'],
  ['/tai-khoan', 'forum.create'],
];

export function requiredPermission(pathname: string): Permission | null {
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  // "." covers exports such as /quan-tri/dang-ky.csv.
  const hit = GUARDS.find(
    ([prefix]) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}.`),
  );
  return hit?.[1] ?? null;
}

export const allowed = (role: Role, pathname: string) => {
  const permission = requiredPermission(pathname);
  return !permission || can(role, permission);
};
