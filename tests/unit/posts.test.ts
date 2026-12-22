import { describe, expect, it } from 'vitest';
import { auditLog } from '@/lib/db/schema';
import {
  createPost,
  deletePost,
  getForEdit,
  getPublished,
  listForStaff,
  listPublished,
  search,
  transition,
  updatePost,
  youtubeId,
} from '@/lib/services/posts';
import { actor, memoryDb, postFields } from './helpers';

const setup = () => {
  const db = memoryDb();
  return { db, editor: actor(db, 'editor'), manager: actor(db, 'manager') };
};

describe('editorial workflow', () => {
  it('draft -> pending -> published, visible to the public only at the end', () => {
    const { db, editor, manager } = setup();
    const post = createPost(db, editor, postFields());
    expect(post.status).toBe('draft');
    expect(post.slug).toBe('cong-qua-cuoi-tuan');
    expect(() => transition(db, editor, post.id, 'publish')).toThrow(/quyền/);
    expect(() => transition(db, manager, post.id, 'publish')).toThrow(/không cho phép/);
    transition(db, editor, post.id, 'submit');
    expect(getPublished(db, 'tin-tuc', post.slug)).toBeUndefined();
    expect(() => updatePost(db, editor, post.id, postFields({ title: 'Sửa lén' }))).toThrow(
      /không còn sửa được/,
    );
    transition(db, manager, post.id, 'publish');
    expect(getPublished(db, 'tin-tuc', post.slug)?.title).toBe('Công quả cuối tuần');
    transition(db, manager, post.id, 'hide');
    expect(getPublished(db, 'tin-tuc', post.slug)).toBeUndefined();
  });

  it('a returned post needs a reason and can be fixed and resubmitted', () => {
    const { db, editor, manager } = setup();
    const post = createPost(db, editor, postFields());
    transition(db, editor, post.id, 'submit');
    expect(() => transition(db, manager, post.id, 'reject', '  ')).toThrow(/lý do/);
    transition(db, manager, post.id, 'reject', 'Thiếu ảnh');
    expect(getForEdit(db, editor, post.id).rejectReason).toBe('Thiếu ảnh');
    updatePost(db, editor, post.id, postFields({ summary: 'Đã bổ sung' }));
    transition(db, editor, post.id, 'submit');
    expect(getForEdit(db, editor, post.id).status).toBe('pending');
  });

  it('an editor cannot read, change or delete a colleague’s post', () => {
    const { db, editor } = setup();
    const other = actor(db, 'editor');
    const post = createPost(db, editor, postFields());
    expect(() => getForEdit(db, other, post.id)).toThrow(/của mình/);
    expect(() => updatePost(db, other, post.id, postFields())).toThrow(/không còn sửa được/);
    expect(() => deletePost(db, other, post.id)).toThrow(/không được xóa/);
    expect(() => transition(db, other, post.id, 'submit')).toThrow(/không cho phép/);
    expect(listForStaff(db, other).rows).toHaveLength(0);
  });

  it('numbers duplicate slugs and validates input', () => {
    const { db, editor } = setup();
    createPost(db, editor, postFields());
    expect(createPost(db, editor, postFields()).slug).toBe('cong-qua-cuoi-tuan-2');
    expect(() => createPost(db, editor, postFields({ title: '' }))).toThrow(/tiêu đề/);
    expect(() => createPost(db, editor, postFields({ date: '1/1/2026' }))).toThrow(/Ngày/);
    expect(() => createPost(db, editor, postFields({ image: '../../etc/passwd' }))).toThrow(/Ảnh/);
    expect(() => createPost(db, editor, postFields({ category: 'ram-le' }))).toThrow(/âm lịch/);
  });

  it('writes who changed what to the audit log', () => {
    const { db, editor } = setup();
    const post = createPost(db, editor, postFields());
    updatePost(db, editor, post.id, postFields({ title: 'Tên mới' }));
    const rows = db.select().from(auditLog).all();
    expect(rows.map((row) => row.action)).toEqual(['post.create', 'post.update']);
    expect(rows[1]).toMatchObject({ actorId: editor.id, ip: '127.0.0.1' });
    expect(JSON.parse(rows[1]!.diff).title).toEqual(['Công quả cuối tuần', 'Tên mới']);
  });

  it('accepts only real YouTube references', () => {
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ?t=3')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('')).toBeNull();
    expect(() => youtubeId('https://evil.example/watch?v=dQw4w9WgXcQ')).toThrow();
    expect(() => youtubeId('javascript:alert(1)')).toThrow();
  });
});

describe('public search', () => {
  it('ignores Vietnamese accents, finds only published posts and survives FTS syntax', () => {
    const { db, manager } = setup();
    const post = createPost(db, manager, postFields({ title: 'Lễ Phật Đản', body: 'tắm Phật' }));
    expect(search(db, 'phat')).toHaveLength(0);
    transition(db, manager, post.id, 'publish');
    expect(search(db, 'phat').map((row) => row.id)).toEqual([post.id]);
    expect(search(db, 'tắm')).toHaveLength(1);
    expect(listPublished(db, 'tin-tuc', { query: 'le phat dan' }).rows).toHaveLength(1);
    for (const hostile of ['"', 'a" OR "b', 'NEAR(', '*', '-phat']) {
      expect(() => search(db, hostile)).not.toThrow();
    }
    deletePost(db, manager, post.id);
    expect(search(db, 'phat')).toHaveLength(0);
  });
});
