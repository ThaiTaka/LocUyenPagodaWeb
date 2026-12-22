import { desc, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { auditLog } from '../db/schema';
import { authorize, type Actor } from './actor';

/** Records writes made by editors and above (CLAUDE.md §5). */
export function record(db: Db, actor: Actor, action: string, target: string, diff: object = {}) {
  if (actor.role === 'member') return;
  db.insert(auditLog)
    .values({
      actorId: actor.id,
      actorName: actor.name,
      action,
      target,
      diff: JSON.stringify(diff),
      ip: actor.ip,
      createdAt: Date.now(),
    })
    .run();
}

export function listAudit(db: Db, actor: Actor | null, page = 1, size = 50) {
  authorize(actor, 'audit.view');
  const total = db
    .select({ n: sql<number>`count(*)` })
    .from(auditLog)
    .get()!.n;
  const rows = db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.id))
    .limit(size)
    .offset((page - 1) * size)
    .all();
  return { rows, pages: Math.max(1, Math.ceil(total / size)) };
}
