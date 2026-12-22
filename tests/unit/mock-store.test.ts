import { describe, expect, it } from 'vitest';
import { apply, initialState, toCsv, visibleTo, type Action, type State } from '@/lib/mock/store';
import seedJson from '../../content/forum.json';

const run = (state: State, ...actions: Action[]) => actions.reduce((s, a) => apply(s, a), state);
const as = (userId: string): Action => ({ type: 'login', userId });
const newTopic: Action = { type: 'topic.create', title: 'Hỏi', body: 'Nội dung' };

describe('mock workflows', () => {
  it('a guest cannot create topics', () => {
    expect(() => apply(initialState(), newTopic)).toThrow(/quyền/);
  });

  it('a member topic stays pending and private until approved', () => {
    let state = run(initialState(), as('u-member'), newTopic);
    const id = state.topics[0]!.id;
    expect(state.topics[0]!.status).toBe('pending');
    expect(visibleTo(state.topics, null)).toHaveLength(0);
    expect(visibleTo(state.topics, state.users[3]!)).toHaveLength(1);
    expect(() =>
      apply(state, { type: 'moderate', target: 'topic', id, status: 'published' }),
    ).toThrow(/quyền/);
    state = run(state, as('u-manager'), {
      type: 'moderate',
      target: 'topic',
      id,
      status: 'published',
    });
    expect(visibleTo(state.topics, null)).toHaveLength(1);
  });

  it('three different reporters hide a topic, one person cannot report twice', () => {
    const topic = {
      id: 't1',
      authorId: 'seed',
      author: 'c',
      title: 'a',
      body: 'b',
      createdAt: '',
      status: 'approved',
      reporters: [],
    };
    const seed = { topics: [topic], comments: [], drafts: [], submissions: [] };
    const report: Action = { type: 'report', target: 'topic', id: 't1' };
    let state = run(initialState(seed), as('u-member'), report);
    expect(() => apply(state, report)).toThrow(/đã báo cáo/);
    state = run(state, as('u-editor'), report);
    expect(state.topics[0]!.status).toBe('published');
    state = run(state, as('u-manager'), report);
    expect(state.topics[0]!.status).toBe('hidden');
  });

  it('editor drafts need a manager, and rejection needs a reason', () => {
    let state = run(initialState(), as('u-editor'), {
      type: 'draft.create',
      title: 'Bài',
      body: 'x',
      link: '',
    });
    const id = state.drafts[0]!.id;
    state = apply(state, { type: 'draft.submit', id });
    expect(() => apply(state, { type: 'draft.review', id, status: 'published' })).toThrow(/quyền/);
    state = apply(state, as('u-manager'));
    expect(() => apply(state, { type: 'draft.review', id, status: 'rejected' })).toThrow(/lý do/);
    state = apply(state, { type: 'draft.review', id, status: 'published' });
    expect(state.drafts[0]!.status).toBe('published');
    expect(state.audit[0]!.action).toBe('draft.review');
  });

  it('loads the sample datasheet with a queue for managers', () => {
    let state = initialState(seedJson);
    expect(visibleTo(state.topics, null).map((t) => t.id)).not.toContain('t-khoa-tu');
    expect(state.topics.filter((t) => t.status === 'pending')).toHaveLength(2);
    // A third report on the seeded "reported" topic hides it.
    state = run(state, as('u-editor'), { type: 'report', target: 'topic', id: 't-quang-cao' });
    expect(state.topics.find((t) => t.id === 't-quang-cao')!.status).toBe('hidden');
  });

  it('rejects non-https links', () => {
    const state = run(initialState(), as('u-editor'));
    expect(() =>
      apply(state, { type: 'draft.create', title: 'a', body: 'b', link: 'javascript:alert(1)' }),
    ).toThrow(/https/);
  });

  it('only admin changes roles, and a locked account loses its session', () => {
    const lock: Action = { type: 'user.lock', userId: 'u-member', locked: true };
    expect(() => run(initialState(), as('u-manager'), lock)).toThrow(/quyền/);
    const state = run(initialState(), as('u-admin'), lock);
    expect(() => apply(state, as('u-member'))).toThrow(/khóa/);
  });

  it('guests can submit forms; CSV has a BOM and neutralises formulas', () => {
    const state = apply(initialState(), {
      type: 'submission.create',
      kind: 'contact',
      name: '=HYPERLINK("x")',
      phone: '0900 000 000',
      message: '',
    });
    const csv = toCsv(state.submissions);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
