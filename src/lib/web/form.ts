import type { AstroGlobal } from 'astro';
import { DomainError } from '../services/errors';

/** Messages shown after a redirect; only these codes can appear in the URL. */
export const FLASH = {
  saved: 'Đã lưu.',
  deleted: 'Đã xóa.',
  sent: 'Đã gửi. Nhà chùa sẽ liên hệ lại khi cần.',
  registered: 'Đã ghi nhận đăng ký của bạn.',
  queued: 'Đã gửi. Nội dung sẽ hiển thị sau khi được duyệt.',
  reported: 'Đã ghi nhận báo cáo.',
  done: 'Đã thực hiện.',
  password: 'Đã đổi mật khẩu.',
  reset: 'Đã đặt lại mật khẩu, hãy đăng nhập.',
} as const;

export type Flash = keyof typeof FLASH;

export interface FormState {
  error: string;
  notice: string;
  /** Submitted values, to refill the form after an error. Passwords are not echoed. */
  values: Record<string, string>;
  csrf: string;
}

/**
 * Post/Redirect/Get for an Astro page. `handle` receives the text fields and the raw form data;
 * returning a Response sends it, throwing a DomainError re-renders the page with the message.
 */
export async function handleForm(
  Astro: AstroGlobal,
  handle: (values: Record<string, string>, data: FormData) => Promise<Response> | Response,
): Promise<FormState | Response> {
  const code = Astro.url.searchParams.get('ok') ?? '';
  const state: FormState = {
    error: '',
    notice: Object.hasOwn(FLASH, code) ? FLASH[code as Flash] : '',
    values: {},
    csrf: Astro.locals.csrf,
  };
  if (Astro.request.method !== 'POST') return state;

  const data = await Astro.request.formData();
  for (const [key, value] of data) if (typeof value === 'string') state.values[key] = value;
  try {
    return await handle(state.values, data);
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    Astro.response.status = error.status;
    state.error = error.message;
    state.notice = '';
    return state;
  }
}

/** 303 so that a refresh never repeats the POST. */
export const done = (Astro: AstroGlobal, path: string, flash: Flash) => {
  const url = new URL(path, Astro.url);
  url.searchParams.set('ok', flash);
  return Astro.redirect(url.pathname + url.search + url.hash, 303);
};

/** Only same-site paths are accepted as a redirect target. */
export const safeNext = (value: string | null | undefined, fallback: string) =>
  value && /^\/(?![/\\])[\w\-./]*$/.test(value) ? value : fallback;

export const positive = (value: string | null | undefined) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 1;
};
