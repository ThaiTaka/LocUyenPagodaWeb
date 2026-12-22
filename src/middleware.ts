import { defineMiddleware } from 'astro:middleware';
import { csrfToken, newToken } from './lib/auth/tokens';
import { getDb } from './lib/db';
import { env } from './lib/env';
import { allowed } from './lib/rbac/guards';
import { userForSession } from './lib/services/users';
import {
  CSP,
  CSRF_COOKIE,
  MAX_BODY_BYTES,
  SECURITY_HEADERS,
  SESSION_COOKIE,
  sameOrigin,
  validCsrf,
} from './lib/web/security';
import { cookieOptions } from './lib/web/session';

const plain = (status: number, message: string) =>
  new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="robots" content="noindex">` +
      `<title>${status}</title><body style="font-family:sans-serif;max-width:32rem;margin:4rem auto">` +
      `<h1>${status}</h1><p>${message}</p><p><a href="/">Về trang chủ</a></p>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...SECURITY_HEADERS } },
  );

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, cookies, url, locals } = context;
  const session = cookies.get(SESSION_COOKIE)?.value ?? '';
  const user = session ? userForSession(getDb(), session) : null;
  const ip = context.clientAddress;
  locals.ip = ip;
  locals.actor = user ? { id: user.id, name: user.name, role: user.role, ip } : null;

  let nonce = cookies.get(CSRF_COOKIE)?.value ?? '';
  if (!/^[\w-]{43}$/.test(nonce)) {
    nonce = newToken();
    cookies.set(CSRF_COOKIE, nonce, cookieOptions());
  }
  // A stale session cookie must not take part in the token.
  const bound = user ? session : '';
  locals.csrf = csrfToken(env.sessionSecret, nonce, bound);

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (request.method !== 'POST') return plain(405, 'Phương thức không được hỗ trợ.');
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
      return plain(413, 'Dữ liệu gửi lên quá lớn (tối đa 3MB).');
    }
    if (!sameOrigin(request.headers.get('origin'), request.headers.get('host'), env.siteUrl)) {
      return plain(403, 'Yêu cầu đến từ trang khác nên bị từ chối.');
    }
    const form = await request
      .clone()
      .formData()
      .catch(() => null);
    if (!validCsrf(env.sessionSecret, nonce, bound, form?.get('_csrf'))) {
      return plain(403, 'Phiên biểu mẫu đã hết hạn. Hãy quay lại, tải lại trang rồi gửi lần nữa.');
    }
  }

  // Guard the route Astro actually matched: the raw URL can spell it differently ("//quan-tri").
  if (!allowed(locals.actor?.role ?? 'guest', context.routePattern)) {
    if (!locals.actor && request.method === 'GET') {
      return context.redirect(`/dang-nhap?next=${encodeURIComponent(url.pathname)}`);
    }
    return plain(403, 'Bạn không có quyền vào khu vực này.');
  }

  const response = await next();
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    // A page may be stricter (no-referrer on the password reset page).
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  if (env.production) response.headers.set('Content-Security-Policy', CSP);
  if (locals.actor || context.routePattern.startsWith('/quan-tri')) {
    response.headers.set('Cache-Control', 'no-store');
  }
  return response;
});
