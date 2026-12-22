import { beforeEach, describe, expect, it } from 'vitest';
import { resetLimits } from '@/lib/auth/rate-limit';
import {
  createComment,
  createTopic,
  editOwn,
  getTopic,
  listTopics,
  moderate,
  moderationQueue,
  removeEntry,
  report,
} from '@/lib/services/forum';
import { actor, memoryDb } from './helpers';

const input = { title: 'Hỏi về ăn chay', body: 'Nội dung câu hỏi' };
const setup = () => {
  const db = memoryDb();
  return { db, member: actor(db, 'member'), manager: actor(db, 'manager') };
};

beforeEach(resetLimits);

describe('pre-moderation', () => {
  it('a member topic is private until a manager approves it', () => {
    const { db, member, manager } = setup();
    const stranger = actor(db, 'member');
    const topic = createTopic(db, member, input);
    expect(topic.status).toBe('pending');
    expect(getTopic(db, null, topic.id)).toBeNull();
    expect(getTopic(db, stranger, topic.id)).toBeNull();
    expect(getTopic(db, member, topic.id)).not.toBeNull();
    expect(listTopics(db, null).rows).toHaveLength(0);
    expect(moderationQueue(db, manager).topics).toHaveLength(1);
    expect(() => moderate(db, member, 'topic', topic.id, 'published')).toThrow(/quyền/);
    expect(() => createComment(db, member, topic.id, { body: 'trả lời' })).toThrow(
      /chưa được duyệt/,
    );
    moderate(db, manager, 'topic', topic.id, 'published');
    expect(getTopic(db, null, topic.id)?.topic.title).toBe(input.title);

    const comment = createComment(db, stranger, topic.id, { body: 'Con xin góp ý' });
    expect(comment.status).toBe('pending');
    expect(getTopic(db, null, topic.id)!.replies).toHaveLength(0);
    expect(getTopic(db, stranger, topic.id)!.replies).toHaveLength(1);
  });

  it('three reporters hide an entry, nobody reports twice, approval clears reports', () => {
    const { db, member, manager } = setup();
    const topic = createTopic(db, member, input);
    moderate(db, manager, 'topic', topic.id, 'published');
    const [a, b, c] = [actor(db, 'member'), actor(db, 'member'), actor(db, 'member')];
    expect(() => report(db, member, 'topic', topic.id)).toThrow(/của mình/);
    report(db, a!, 'topic', topic.id);
    expect(() => report(db, a!, 'topic', topic.id)).toThrow(/đã báo cáo/);
    report(db, b!, 'topic', topic.id);
    expect(getTopic(db, null, topic.id)).not.toBeNull();
    report(db, c!, 'topic', topic.id);
    expect(getTopic(db, null, topic.id)).toBeNull();
    expect(moderationQueue(db, manager).topics[0]!.reports).toBe(3);
    // Editing must not bring a hidden entry back.
    expect(() => editOwn(db, member, 'topic', topic.id, input)).toThrow(/bị ẩn/);
    moderate(db, manager, 'topic', topic.id, 'published');
    expect(moderationQueue(db, manager).topics).toHaveLength(0);
  });

  it('authors edit and delete only their own entries; an edit returns to the queue', () => {
    const { db, member, manager } = setup();
    const stranger = actor(db, 'member');
    const topic = createTopic(db, member, input);
    moderate(db, manager, 'topic', topic.id, 'published');
    expect(() => editOwn(db, stranger, 'topic', topic.id, input)).toThrow(/của mình/);
    expect(() => removeEntry(db, stranger, 'topic', topic.id)).toThrow(/của mình/);
    editOwn(db, member, 'topic', topic.id, { ...input, body: 'Đã sửa' });
    expect(getTopic(db, null, topic.id)).toBeNull();
    removeEntry(db, member, 'topic', topic.id);
    expect(getTopic(db, manager, topic.id)).toBeNull();
  });

  it('rejects empty content and searches without accents', () => {
    const { db, manager } = setup();
    expect(() => createTopic(db, manager, { title: 'ab', body: '' })).toThrow();
    createTopic(db, manager, input);
    expect(listTopics(db, null, { query: 'an chay' }).rows).toHaveLength(1);
    expect(listTopics(db, null, { query: 'không có' }).rows).toHaveLength(0);
  });
});
