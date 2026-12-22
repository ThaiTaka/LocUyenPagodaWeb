import { can, ROLE_LABELS, ROLES } from '@/lib/rbac/permissions';
import { currentRole, currentUser, toCsv, type User } from '@/lib/mock/store';
import { Alert, DemoNotice, formValues, Status } from './ui';
import { useMockStore } from './useMockStore';

interface Props {
  dishes: { id: string; name: string }[];
}

export default function AdminApp({ dishes }: Props) {
  const { state, error, dispatch } = useMockStore();
  if (!state) return <p>Đang tải…</p>;

  const user = currentUser(state);
  const role = currentRole(state);
  if (!user || !can(role, 'post.draft')) {
    return (
      <div class="card">
        <p>
          <strong>403 — Không đủ quyền.</strong> Khu này dành cho Biên tập viên, Ban quản lý và
          Admin.
        </p>
        <a class="btn mt-3" href="/dang-nhap">
          Đăng nhập tài khoản thử
        </a>
      </div>
    );
  }

  const drafts = can(role, 'post.publish')
    ? state.drafts.filter((draft) => draft.authorId === user.id || draft.status !== 'draft')
    : state.drafts.filter((draft) => draft.authorId === user.id);

  const exportCsv = () => {
    const url = URL.createObjectURL(
      new Blob([toCsv(state.submissions)], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'danh-sach-thu.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div class="space-y-6">
      <DemoNotice />
      <p>
        {user.name} — <strong>{ROLE_LABELS[user.role]}</strong> · <a href="/dang-xuat">Đăng xuất</a>
      </p>
      <Alert text={error} />

      <section class="card space-y-3">
        <h2 class="text-xl font-semibold">Soạn bài nháp</h2>
        <form
          class="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const values = formValues(form);
            const ok = dispatch({
              type: 'draft.create',
              title: values.title!,
              body: values.body!,
              link: values.link ?? '',
            });
            if (ok) form.reset();
          }}
        >
          <label class="block">
            Tiêu đề
            <input class="field" name="title" maxLength={150} required />
          </label>
          <label class="block">
            Nội dung
            <textarea class="field" name="body" rows={4} maxLength={2000} required />
          </label>
          <label class="block">
            Link ảnh hoặc YouTube (tùy chọn)
            <input class="field" name="link" type="url" placeholder="https://" />
          </label>
          <button class="btn">Lưu nháp</button>
        </form>

        <ul class="space-y-3">
          {drafts.map((draft) => (
            <li class="border-t border-line pt-3" key={draft.id}>
              <p class="font-semibold">
                {draft.title} <Status value={draft.status} />
              </p>
              <p class="whitespace-pre-line">{draft.body}</p>
              {draft.link && <p class="text-sm break-all text-muted">{draft.link}</p>}
              {draft.reason && <p>Lý do từ chối: {draft.reason}</p>}
              <div class="mt-2 flex flex-wrap gap-2">
                {draft.authorId === user.id && ['draft', 'rejected'].includes(draft.status) && (
                  <button
                    type="button"
                    class="btn"
                    onClick={() => dispatch({ type: 'draft.submit', id: draft.id })}
                  >
                    Gửi duyệt
                  </button>
                )}
                {can(role, 'post.publish') && draft.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      class="btn"
                      onClick={() =>
                        dispatch({ type: 'draft.review', id: draft.id, status: 'published' })
                      }
                    >
                      Duyệt
                    </button>
                    <button
                      type="button"
                      class="btn-ghost"
                      onClick={() =>
                        dispatch({
                          type: 'draft.review',
                          id: draft.id,
                          status: 'rejected',
                          reason: window.prompt('Lý do từ chối?') ?? '',
                        })
                      }
                    >
                      Từ chối
                    </button>
                  </>
                )}
                {can(role, 'post.hide') && draft.status === 'published' && (
                  <button
                    type="button"
                    class="btn-ghost"
                    onClick={() =>
                      dispatch({ type: 'draft.review', id: draft.id, status: 'hidden' })
                    }
                  >
                    Ẩn bài
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <p class="text-sm text-muted">
          Bài thử không xuất hiện trên trang công khai. Duyệt bài diễn đàn tại{' '}
          <a href="/dien-dan">trang Diễn đàn</a>.
        </p>
      </section>

      {can(role, 'menu.manage') && (
        <section class="card">
          <h2 class="text-xl font-semibold">Thực đơn Uyển Lạc Viên — đánh dấu hết món</h2>
          <ul class="mt-2 grid gap-2 sm:grid-cols-2">
            {dishes.map((dish) => (
              <li key={dish.id}>
                <label class="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={state.soldOut[dish.id] ?? false}
                    onChange={(event) =>
                      dispatch({
                        type: 'menu.toggle',
                        itemId: dish.id,
                        soldOut: event.currentTarget.checked,
                      })
                    }
                  />
                  {dish.name}
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      {can(role, 'export.lists') && (
        <section class="card space-y-2">
          <h2 class="text-xl font-semibold">Liên hệ và đăng ký ({state.submissions.length})</h2>
          <ul>
            {state.submissions.map((item) => (
              <li class="border-t border-line py-2" key={item.id}>
                {item.kind === 'contact' ? 'Liên hệ' : 'Đăng ký'}: {item.name} · {item.phone}
                {item.message && <span class="block text-sm">{item.message}</span>}
              </li>
            ))}
          </ul>
          <button
            type="button"
            class="btn"
            disabled={state.submissions.length === 0}
            onClick={exportCsv}
          >
            Xuất CSV
          </button>
        </section>
      )}

      {can(role, 'roles.manage') && (
        <section class="card">
          <h2 class="text-xl font-semibold">Người dùng và phân quyền</h2>
          <ul>
            {state.users.map((item) => (
              <li class="flex flex-wrap items-center gap-2 border-t border-line py-2" key={item.id}>
                <span class="min-w-40 flex-1">{item.name}</span>
                <select
                  class="field w-auto"
                  aria-label={`Vai trò của ${item.name}`}
                  disabled={item.id === user.id}
                  value={item.role}
                  onChange={(event) =>
                    dispatch({
                      type: 'user.role',
                      userId: item.id,
                      role: event.currentTarget.value as User['role'],
                    })
                  }
                >
                  {ROLES.filter((value) => value !== 'guest').map((value) => (
                    <option value={value}>{ROLE_LABELS[value]}</option>
                  ))}
                </select>
                <button
                  type="button"
                  class="btn-ghost"
                  disabled={item.id === user.id}
                  onClick={() =>
                    dispatch({ type: 'user.lock', userId: item.id, locked: !item.locked })
                  }
                >
                  {item.locked ? 'Mở khóa' : 'Khóa'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {can(role, 'audit.view') && (
        <section class="card">
          <h2 class="text-xl font-semibold">Nhật ký thao tác</h2>
          <ul class="text-sm">
            {state.audit.slice(0, 30).map((row) => (
              <li>
                {new Date(row.at).toLocaleString('vi-VN')} — {row.actor}: {row.action} ({row.target}
                )
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
