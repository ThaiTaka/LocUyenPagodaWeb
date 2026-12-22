import { can, type Permission, type Role } from '../rbac/permissions';
import { allow, type LimitName } from '../auth/rate-limit';
import { DomainError } from './errors';

/** Who is acting. Built by the middleware from the session, never from request input. */
export interface Actor {
  id: number;
  name: string;
  role: Exclude<Role, 'guest'>;
  ip: string;
}

export function authorize(actor: Actor | null, permission: Permission): Actor {
  if (!actor) throw new DomainError('Vui lòng đăng nhập.', 401);
  if (!can(actor.role, permission)) throw new DomainError('Bạn không có quyền làm việc này.', 403);
  return actor;
}

export function limit(name: LimitName, key: string) {
  if (!allow(name, key)) {
    throw new DomainError('Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.', 429);
  }
}
