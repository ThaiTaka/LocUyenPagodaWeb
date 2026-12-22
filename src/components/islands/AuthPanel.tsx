import { ROLE_LABELS } from '@/lib/rbac/permissions';
import { currentUser } from '@/lib/mock/store';
import { Alert, DemoNotice, formValues } from './ui';
import { useMockStore } from './useMockStore';

export default function AuthPanel({ mode }: { mode: 'login' | 'register' | 'logout' }) {
  const { state, error, dispatch, reset } = useMockStore();
  if (!state) return <p>Đang tải…</p>;
  const user = currentUser(state);

  return (
    <div>
      <DemoNotice />
      <Alert text={error} />
      {user ? (
        <div class="card space-y-3">
          <p>
            Đang đăng nhập: <strong>{user.name}</strong> ({ROLE_LABELS[user.role]})
          </p>
          <div class="flex flex-wrap gap-2">
            <a class="btn" href="/dien-dan">
              Vào diễn đàn
            </a>
            <a class="btn" href="/quan-tri">
              Khu quản trị thử
            </a>
            <button type="button" class="btn-ghost" onClick={() => dispatch({ type: 'logout' })}>
              Đăng xuất
            </button>
          </div>
        </div>
      ) : mode === 'register' ? (
        <form
          class="card space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            dispatch({ type: 'register', name: formValues(event.currentTarget).name ?? '' });
          }}
        >
          <label class="block">
            Tên hiển thị
            <input class="field" name="name" maxLength={60} required />
          </label>
          <p class="text-sm text-muted">Bản thử không cần mật khẩu — đừng nhập thông tin thật.</p>
          <button class="btn">Tạo tài khoản thử</button>
        </form>
      ) : mode === 'login' ? (
        <div class="card space-y-3">
          <p>Chọn một tài khoản thử để đăng nhập:</p>
          <div class="flex flex-wrap gap-2">
            {state.users.map((item) => (
              <button
                type="button"
                class="btn"
                disabled={item.locked}
                onClick={() => dispatch({ type: 'login', userId: item.id })}
              >
                {item.name}
                {item.locked ? ' (đã khóa)' : ''}
              </button>
            ))}
          </div>
          <p>
            Chưa có tài khoản? <a href="/dang-ky">Đăng ký thử</a>
          </p>
          <button type="button" class="btn-ghost" onClick={reset}>
            Xóa dữ liệu thử
          </button>
        </div>
      ) : (
        <p class="card">
          Bạn đã đăng xuất. <a href="/dang-nhap">Đăng nhập lại</a>
        </p>
      )}
    </div>
  );
}
