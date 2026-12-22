import type { Db } from '../db';
import type { Actor } from '../services/actor';
import { DomainError } from '../services/errors';
import { editOwn, moderate, removeEntry, report, type Target } from '../services/forum';

/** Handles the buttons of a forum entry and returns the flash code to show. */
export function forumAction(db: Db, actor: Actor | null, values: Record<string, string>) {
  const target: Target = values.target === 'topic' ? 'topic' : 'comment';
  const id = Number(values.id);
  switch (values.action) {
    case 'report':
      report(db, actor, target, id);
      return 'reported' as const;
    case 'edit':
      editOwn(db, actor, target, id, values);
      return 'saved' as const;
    case 'delete':
      removeEntry(db, actor, target, id);
      return 'deleted' as const;
    case 'published':
    case 'rejected':
    case 'hidden':
      moderate(db, actor, target, id, values.action);
      return 'done' as const;
    default:
      throw new DomainError('Thao tác không hợp lệ.');
  }
}
