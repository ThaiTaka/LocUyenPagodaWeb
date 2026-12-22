import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const newToken = () => randomBytes(32).toString('base64url');

/** Only hashes of session and reset tokens are stored. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const csrfToken = (secret: string, nonce: string, sessionToken = '') =>
  createHmac('sha256', secret).update(`${nonce}.${sessionToken}`).digest('base64url');

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
