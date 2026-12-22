import { useState } from 'preact/hooks';
import type { Submission } from '@/lib/mock/store';
import { Alert, formValues } from './ui';
import { useMockStore } from './useMockStore';

interface Props {
  kind: Submission['kind'];
  phone: string;
  subject?: string;
}

export default function GuestForm({ kind, phone, subject }: Props) {
  const { state, error, dispatch } = useMockStore();
  const [done, setDone] = useState(false);
  if (!state) return <p>Đang tải biểu mẫu…</p>;

  return (
    <form
      class="card space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = formValues(form);
        if (values.website) return; // honeypot
        const ok = dispatch({
          type: 'submission.create',
          kind,
          name: values.name!,
          phone: values.phone!,
          message: [subject, values.message].filter(Boolean).join(' — '),
        });
        setDone(ok);
        if (ok) form.reset();
      }}
    >
      <h2 class="text-xl font-semibold">
        {kind === 'contact' ? 'Gửi liên hệ (thử)' : 'Đăng ký tham dự (thử)'}
      </h2>
      <p class="rounded-lg bg-mint p-3 text-sm">
        Biểu mẫu đang thử nghiệm và <strong>không gửi đến nhà chùa</strong>. Cần liên hệ thật xin
        gọi <a href={`tel:${phone}`}>{phone}</a>.
      </p>
      <label class="block">
        Họ tên
        <input class="field" name="name" maxLength={80} required />
      </label>
      <label class="block">
        Số điện thoại
        <input class="field" name="phone" type="tel" inputMode="numeric" required />
      </label>
      <label class="block">
        Lời nhắn
        <textarea class="field" name="message" rows={3} maxLength={1000} />
      </label>
      <label class="absolute -left-[999rem]" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label class="flex gap-2">
        <input type="checkbox" name="consent" required />
        <span>
          Tôi đồng ý lưu các thông tin trên theo{' '}
          <a href="/thong-tin#du-lieu-ca-nhan">chính sách dữ liệu cá nhân</a>.
        </span>
      </label>
      <button class="btn">Gửi thử</button>
      <Alert text={error} />
      {done && <p role="status">Đã lưu trên trình duyệt này (chưa gửi đến chùa).</p>}
    </form>
  );
}
