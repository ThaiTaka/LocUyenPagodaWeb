import { beforeEach, describe, expect, it } from 'vitest';
import { resetLimits } from '@/lib/auth/rate-limit';
import { toCsv } from '@/lib/csv';
import { submissions } from '@/lib/db/schema';
import { createPost, transition } from '@/lib/services/posts';
import { createSubmission, exportCsv } from '@/lib/services/submissions';
import { actor, memoryDb, postFields } from './helpers';

const form = { name: 'Nguyễn Văn A', phone: '0900 000 000', consent: 'on' };

beforeEach(resetLimits);

describe('guest forms', () => {
  it('validates, requires consent and ignores bots', () => {
    const db = memoryDb();
    expect(() => createSubmission(db, { ...form, consent: undefined }, 'a')).toThrow(/đồng ý/);
    expect(() => createSubmission(db, { ...form, phone: '12345' }, 'a')).toThrow(/10 chữ số/);
    expect(() => createSubmission(db, { ...form, email: 'sai' }, 'a')).toThrow(/Email/);
    expect(() => createSubmission(db, { ...form, name: '' }, 'a')).toThrow(/họ tên/);
    expect(createSubmission(db, { ...form, website: 'http://spam' }, 'a')).toBe(false);
    expect(db.select().from(submissions).all()).toHaveLength(0);
    expect(createSubmission(db, form, 'a')).toBe(true);
    expect(db.select().from(submissions).get()).toMatchObject({
      kind: 'contact',
      phone: '0900000000',
    });
  });

  it('limits one address to ten submissions an hour', () => {
    const db = memoryDb();
    for (let i = 0; i < 10; i++) createSubmission(db, form, 'b');
    expect(() => createSubmission(db, form, 'b')).toThrow(/quá nhiều/);
    expect(createSubmission(db, form, 'c')).toBe(true);
  });

  it('registers only for an open course that still has room', () => {
    const db = memoryDb();
    const manager = actor(db, 'manager');
    const course = createPost(
      db,
      manager,
      postFields({
        category: 'khoa-tu',
        registration: 'on',
        courseStatus: 'open',
        capacity: '1',
      }),
    );
    expect(() => createSubmission(db, form, 'd', course.id)).toThrow(/không nhận/); // still a draft
    transition(db, manager, course.id, 'publish');
    createSubmission(db, form, 'd', course.id);
    expect(() => createSubmission(db, form, 'd', course.id)).toThrow(/đủ số người/);
    expect(exportCsv(db, manager)).toContain('"Đăng ký","Công quả cuối tuần"');
  });
});

describe('CSV export', () => {
  it('has a BOM, escapes quotes and neutralises spreadsheet formulas', () => {
    const csv = toCsv(['Tên'], [['=HYPERLINK("x")'], ['@cmd'], ['+1'], ['Hòa "nhỏ"']]);
    expect(csv.startsWith('\uFEFF"Tên"\r\n')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"'@cmd"`);
    expect(csv).toContain(`"'+1"`);
    expect(csv).toContain('"Hòa ""nhỏ"""');
  });
});
