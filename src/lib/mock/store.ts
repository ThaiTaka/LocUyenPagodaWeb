// P01 mock of the P04-P10 backend: pure state transitions, persisted in the visitor's browser only.
// It demonstrates the workflows; it is NOT a security boundary.
import { can, type Permission, type Role } from '../rbac/permissions';

export const REPORT_HIDE_THRESHOLD = 3;

export interface User {
  id: string;
  name: string;
  role: Exclude<Role, 'guest'>;
  locked: boolean;
}

export type ModerationStatus = 'pending' | 'published' | 'rejected' | 'hidden';

interface ForumEntry {
  id: string;
  authorId: string;
  author: string;
  body: string;
  createdAt: string;
  status: ModerationStatus;
  reporters: string[];
}

export interface Topic extends ForumEntry {
  title: string;
}

export interface Comment extends ForumEntry {
  topicId: string;
}

export interface Draft {
  id: string;
  authorId: string;
  title: string;
  body: string;
  link: string;
  status: 'draft' | ModerationStatus;
  reason: string;
}

export interface Submission {
  id: string;
  kind: 'contact' | 'registration';
  name: string;
  phone: string;
  message: string;
  createdAt: string;
}

export interface State {
  sessionUserId: string | null;
  users: User[];
  topics: Topic[];
  comments: Comment[];
  drafts: Draft[];
  submissions: Submission[];
  soldOut: Record<string, boolean>;
  audit: { at: string; actor: string; action: string; target: string }[];
}

export type Action =
  | { type: 'login'; userId: string }
  | { type: 'logout' }
  | { type: 'register'; name: string }
  | { type: 'topic.create'; title: string; body: string }
  | { type: 'comment.create'; topicId: string; body: string }
  | { type: 'report'; target: 'topic' | 'comment'; id: string }
  | { type: 'moderate'; target: 'topic' | 'comment'; id: string; status: ModerationStatus }
  | { type: 'draft.create'; title: string; body: string; link: string }
  | { type: 'draft.submit'; id: string }
  | { type: 'draft.review'; id: string; status: ModerationStatus; reason?: string }
  | {
      type: 'submission.create';
      kind: Submission['kind'];
      name: string;
      phone: string;
      message: string;
    }
  | { type: 'menu.toggle'; itemId: string; soldOut: boolean }
  | { type: 'user.role'; userId: string; role: User['role'] }
  | { type: 'user.lock'; userId: string; locked: boolean };

type SeedStatus = 'approved' | 'pending' | 'reported';
type Seeded<T> = Omit<T, 'status'> & { status: string };

export interface Seed {
  topics: Seeded<Topic>[];
  comments: Seeded<Comment>[];
  drafts: Seeded<Draft>[];
  submissions: {
    id: string;
    kind: string;
    name: string;
    phone: string;
    message: string;
    createdAt: string;
  }[];
}

/** "approved" and "reported" entries are public until enough people report them. */
function fromSeed<T extends { status: string; reporters: string[] }>(entry: T) {
  const hidden = entry.reporters.length >= REPORT_HIDE_THRESHOLD;
  const status: ModerationStatus =
    (entry.status as SeedStatus) === 'pending' ? 'pending' : hidden ? 'hidden' : 'published';
  return { ...entry, status, reporters: [...entry.reporters] };
}

export const DEMO_USERS: User[] = [
  { id: 'u-admin', name: 'Quản trị (thử)', role: 'admin', locked: false },
  { id: 'u-manager', name: 'Ban quản lý (thử)', role: 'manager', locked: false },
  { id: 'u-editor', name: 'Biên tập viên (thử)', role: 'editor', locked: false },
  { id: 'u-member', name: 'Phật tử (thử)', role: 'member', locked: false },
];

export const initialState = (seed?: Seed): State => ({
  sessionUserId: null,
  users: DEMO_USERS.map((user) => ({ ...user })),
  topics: (seed?.topics ?? []).map(fromSeed),
  comments: (seed?.comments ?? []).map(fromSeed),
  drafts: (seed?.drafts ?? []).map((draft) => ({ ...draft }) as Draft),
  submissions: (seed?.submissions ?? []).map((item) => ({ ...item }) as Submission),
  soldOut: {},
  audit: [],
});

export class MockError extends Error {}

export const currentUser = (state: State): User | null =>
  state.users.find((user) => user.id === state.sessionUserId && !user.locked) ?? null;

export const currentRole = (state: State): Role => currentUser(state)?.role ?? 'guest';

/** Published entries are public; authors also see their own pending or hidden ones. */
export function visibleTo<T extends { status: string; authorId: string }>(
  entries: T[],
  user: User | null,
): T[] {
  return entries.filter(
    (entry) => entry.status === 'published' || (user !== null && entry.authorId === user.id),
  );
}

function required(value: string, label: string, max = 2000): string {
  const text = value.trim();
  if (!text) throw new MockError(`Vui lòng nhập ${label}.`);
  if (text.length > max) throw new MockError(`${label} dài quá ${max} ký tự.`);
  return text;
}

function authorize(state: State, permission: Permission): User {
  const user = currentUser(state);
  if (!user || !can(user.role, permission)) throw new MockError('Bạn không có quyền làm việc này.');
  return user;
}

function find<T extends { id: string }>(list: T[], id: string): T {
  const item = list.find((entry) => entry.id === id);
  if (!item) throw new MockError('Không tìm thấy mục này.');
  return item;
}

/** Returns a new state, or throws MockError leaving the input untouched. */
export function apply(input: State, action: Action, now = new Date().toISOString()): State {
  const state = structuredClone(input);
  const newId = (prefix: string, list: unknown[]) => `${prefix}-${Date.parse(now)}-${list.length}`;
  const audit = (actor: User, target: string) => {
    // CLAUDE.md §5: audit every write made by editor and above.
    if (actor.role !== 'member') {
      state.audit.unshift({ at: now, actor: actor.name, action: action.type, target });
    }
  };
  const entry = (user: User, body: string) => ({
    authorId: user.id,
    author: user.name,
    body: required(body, 'nội dung'),
    createdAt: now,
    status: 'pending' as const,
    reporters: [],
  });

  switch (action.type) {
    case 'login': {
      const user = find(state.users, action.userId);
      if (user.locked) throw new MockError('Tài khoản đã bị khóa.');
      state.sessionUserId = user.id;
      break;
    }
    case 'logout':
      state.sessionUserId = null;
      break;
    case 'register': {
      const id = newId('u', state.users);
      state.users.push({
        id,
        name: required(action.name, 'tên', 60),
        role: 'member',
        locked: false,
      });
      state.sessionUserId = id;
      break;
    }
    case 'topic.create': {
      const user = authorize(state, 'forum.create');
      const topic = {
        id: newId('t', state.topics),
        title: required(action.title, 'tiêu đề', 150),
        ...entry(user, action.body),
      };
      state.topics.unshift(topic);
      audit(user, topic.id);
      break;
    }
    case 'comment.create': {
      const user = authorize(state, 'forum.comment');
      const topic = find(state.topics, action.topicId);
      if (topic.status !== 'published') throw new MockError('Chủ đề chưa được duyệt.');
      const comment = {
        id: newId('c', state.comments),
        topicId: topic.id,
        ...entry(user, action.body),
      };
      state.comments.push(comment);
      audit(user, comment.id);
      break;
    }
    case 'report': {
      const user = authorize(state, 'forum.report');
      const target = find<ForumEntry>(
        action.target === 'topic' ? state.topics : state.comments,
        action.id,
      );
      if (target.reporters.includes(user.id)) throw new MockError('Bạn đã báo cáo mục này.');
      target.reporters.push(user.id);
      if (target.reporters.length >= REPORT_HIDE_THRESHOLD) target.status = 'hidden';
      audit(user, target.id);
      break;
    }
    case 'moderate': {
      const user = authorize(state, 'forum.moderate');
      const target = find<ForumEntry>(
        action.target === 'topic' ? state.topics : state.comments,
        action.id,
      );
      target.status = action.status;
      if (action.status === 'published') target.reporters = [];
      audit(user, target.id);
      break;
    }
    case 'draft.create': {
      const user = authorize(state, 'post.draft');
      const link = action.link.trim();
      if (link && !/^https:\/\//i.test(link))
        throw new MockError('Liên kết phải bắt đầu bằng https://');
      const draft: Draft = {
        id: newId('d', state.drafts),
        authorId: user.id,
        title: required(action.title, 'tiêu đề', 150),
        body: required(action.body, 'nội dung'),
        link,
        status: 'draft',
        reason: '',
      };
      state.drafts.unshift(draft);
      audit(user, draft.id);
      break;
    }
    case 'draft.submit': {
      const user = authorize(state, 'post.submit');
      const draft = find(state.drafts, action.id);
      if (draft.authorId !== user.id) throw new MockError('Chỉ tác giả được gửi duyệt.');
      if (draft.status !== 'draft' && draft.status !== 'rejected') {
        throw new MockError('Bài này không ở trạng thái nháp.');
      }
      draft.status = 'pending';
      audit(user, draft.id);
      break;
    }
    case 'draft.review': {
      const user = authorize(state, action.status === 'hidden' ? 'post.hide' : 'post.publish');
      const draft = find(state.drafts, action.id);
      const expected = action.status === 'hidden' ? 'published' : 'pending';
      if (draft.status !== expected) throw new MockError('Trạng thái bài không phù hợp.');
      draft.reason =
        action.status === 'rejected' ? required(action.reason ?? '', 'lý do', 300) : '';
      draft.status = action.status;
      audit(user, draft.id);
      break;
    }
    case 'submission.create': {
      // Open to guests, so there is no authorize() call.
      if (!/^0\d{9}$/.test(action.phone.replace(/\s/g, ''))) {
        throw new MockError('Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.');
      }
      state.submissions.unshift({
        id: newId('s', state.submissions),
        kind: action.kind,
        name: required(action.name, 'họ tên', 80),
        phone: action.phone.replace(/\s/g, ''),
        message: action.message.trim().slice(0, 1000),
        createdAt: now,
      });
      break;
    }
    case 'menu.toggle': {
      const user = authorize(state, 'menu.manage');
      state.soldOut[action.itemId] = action.soldOut;
      audit(user, action.itemId);
      break;
    }
    case 'user.role':
    case 'user.lock': {
      const user = authorize(state, action.type === 'user.role' ? 'roles.manage' : 'users.lock');
      const target = find(state.users, action.userId);
      if (target.id === user.id)
        throw new MockError('Không thể tự đổi quyền hoặc khóa chính mình.');
      if (action.type === 'user.role') target.role = action.role;
      else target.locked = action.locked;
      audit(user, target.id);
      break;
    }
  }
  return state;
}

/** CSV with UTF-8 BOM for Excel; cells that look like formulas are neutralised. */
export function toCsv(rows: Submission[]): string {
  const cell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const header = ['Loại', 'Họ tên', 'Điện thoại', 'Nội dung', 'Thời gian'];
  const body = rows.map((row) => [
    row.kind === 'contact' ? 'Liên hệ' : 'Đăng ký',
    row.name,
    row.phone,
    row.message,
    row.createdAt,
  ]);
  return '\uFEFF' + [header, ...body].map((row) => row.map(cell).join(',')).join('\r\n');
}
