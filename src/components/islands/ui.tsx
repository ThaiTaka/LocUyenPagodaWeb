export const STATUS_LABELS: Record<string, string> = {
  draft: 'Nháp',
  pending: 'Chờ duyệt',
  published: 'Đã duyệt',
  rejected: 'Từ chối',
  hidden: 'Đã ẩn',
};

export const Status = ({ value }: { value: string }) => (
  <span class={value === 'published' ? 'badge' : 'badge badge-accent'}>{STATUS_LABELS[value]}</span>
);

export const Alert = ({ text }: { text: string }) =>
  text ? (
    <p role="alert" class="my-3 rounded-lg border-2 border-accent bg-surface p-3">
      {text}
    </p>
  ) : null;

export const DemoNotice = () => (
  <p class="my-4 rounded-lg bg-mint p-3 text-sm">
    <strong>Bản chạy thử:</strong> dữ liệu chỉ lưu trên trình duyệt này, không gửi về nhà chùa và
    không phải tài khoản thật.
  </p>
);

export const formValues = (form: HTMLFormElement) =>
  Object.fromEntries(new FormData(form)) as Record<string, string>;
