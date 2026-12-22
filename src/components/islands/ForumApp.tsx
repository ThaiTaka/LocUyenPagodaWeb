import { can, ROLE_LABELS } from '@/lib/rbac/permissions';
import {
  currentRole,
  currentUser,
  visibleTo,
  type Comment,
  type SeedTopic,
  type Topic,
} from '@/lib/mock/store';
import { Alert, DemoNotice, formValues, Status } from './ui';
import { useMockStore } from './useMockStore';

export default function ForumApp({ seed }: { seed: SeedTopic[] }) {
  const { state, error, dispatch } = useMockStore(seed);
  if (!state) return <p>Đang tải diễn đàn…</p>;

  const user = currentUser(state);
  const role = currentRole(state);
  const moderator = can(role, 'forum.moderate');
  // Moderators see everything, including the queue.
  const topics = moderator ? state.topics : visibleTo(state.topics, user);
  const comments = moderator ? state.comments : visibleTo(state.comments, user);

  const actions = (target: 'topic' | 'comment', item: Topic | Comment) => (
    <div class="mt-2 flex flex-wrap items-center gap-2 text-sm">
      {item.status !== 'published' && <Status value={item.status} />}
      {can(role, 'forum.report') && item.status === 'published' && item.authorId !== user?.id && (
        <button
          type="button"
          class="btn-ghost"
          onClick={() => dispatch({ type: 'report', target, id: item.id })}
        >
          Báo cáo vi phạm
        </button>
      )}
      {moderator && (
        <>
          {item.reporters.length > 0 && <span>{item.reporters.length} báo cáo</span>}
          {item.status !== 'published' && (
            <button
              type="button"
              class="btn"
              onClick={() =>
                dispatch({ type: 'moderate', target, id: item.id, status: 'published' })
              }
            >
              Duyệt
            </button>
          )}
          <button
            type="button"
            class="btn-ghost"
            onClick={() =>
              dispatch({
                type: 'moderate',
                target,
                id: item.id,
                status: item.status === 'published' ? 'hidden' : 'rejected',
              })
            }
          >
            {item.status === 'published' ? 'Ẩn' : 'Từ chối'}
          </button>
        </>
      )}
    </div>
  );

  const submit = (event: Event, send: (values: Record<string, string>) => boolean) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    if (send(formValues(form))) form.reset();
  };

  return (
    <div>
      <DemoNotice />
      <p class="my-3">
        {user ? (
          <>
            Xin chào <strong>{user.name}</strong> ({ROLE_LABELS[user.role]}) ·{' '}
            <a href="/dang-xuat">Đổi tài khoản</a>
          </>
        ) : (
          <>
            Bạn đang xem với tư cách khách. <a href="/dang-nhap">Đăng nhập</a> hoặc{' '}
            <a href="/dang-ky">đăng ký</a> để tham gia.
          </>
        )}
      </p>
      <Alert text={error} />

      {can(role, 'forum.create') && (
        <form
          class="card space-y-3"
          onSubmit={(event) =>
            submit(event, (values) =>
              dispatch({ type: 'topic.create', title: values.title!, body: values.body! }),
            )
          }
        >
          <h2 class="text-xl font-semibold">Tạo chủ đề mới</h2>
          <label class="block">
            Tiêu đề
            <input class="field" name="title" maxLength={150} required />
          </label>
          <label class="block">
            Nội dung
            <textarea class="field" name="body" rows={4} maxLength={2000} required />
          </label>
          <button class="btn">Gửi (chờ duyệt)</button>
        </form>
      )}

      <ul class="mt-6 space-y-4">
        {topics.map((topic) => (
          <li class="card" key={topic.id}>
            <h2 class="text-xl font-semibold">{topic.title}</h2>
            <p class="text-sm text-muted">{topic.author}</p>
            <p class="mt-2 whitespace-pre-line">{topic.body}</p>
            {actions('topic', topic)}
            <ul class="mt-3 space-y-3 border-l-4 border-line pl-3">
              {comments
                .filter((comment) => comment.topicId === topic.id)
                .map((comment) => (
                  <li key={comment.id}>
                    <p class="text-sm text-muted">{comment.author}</p>
                    <p class="whitespace-pre-line">{comment.body}</p>
                    {actions('comment', comment)}
                  </li>
                ))}
            </ul>
            {can(role, 'forum.comment') && topic.status === 'published' && (
              <form
                class="mt-3 flex flex-wrap items-end gap-2"
                onSubmit={(event) =>
                  submit(event, (values) =>
                    dispatch({ type: 'comment.create', topicId: topic.id, body: values.body! }),
                  )
                }
              >
                <label class="min-w-0 flex-1">
                  <span class="sr-only">Bình luận cho {topic.title}</span>
                  <input class="field" name="body" placeholder="Viết bình luận…" required />
                </label>
                <button class="btn">Bình luận</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
