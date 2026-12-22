import { csrfToken, safeEqual } from '../auth/tokens';

export const SESSION_COOKIE = 'lu_session';
export const CSRF_COOKIE = 'lu_csrf';
// 2MB image plus form fields.
export const MAX_BODY_BYTES = 3 * 1024 * 1024;

/** A browser-sent Origin must match the host being served or the configured site. */
export function sameOrigin(origin: string | null, host: string | null, siteUrl: string) {
  if (!origin) return true; // non-browser clients; the CSRF token still applies
  try {
    const url = new URL(origin);
    return url.host === host || url.origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}

export function validCsrf(secret: string, nonce: string, session: string, given: unknown) {
  return typeof given === 'string' && safeEqual(given, csrfToken(secret, nonce, session));
}

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

// Inline scripts exist (image fallback, small Astro bundles), hence 'unsafe-inline'. Remote image
// hosts cover the reference photos of the test build.
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://dalatdidau.com https://www.thapnhang.com https://upload.wikimedia.org",
  "media-src 'self'",
  'frame-src https://www.youtube-nocookie.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
