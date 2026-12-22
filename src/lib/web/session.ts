import type { AstroCookies } from 'astro';
import { env } from '../env';
import { SESSION_MS } from '../services/users';
import { SESSION_COOKIE } from './security';

export const cookieOptions = () => ({
  path: '/',
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.siteUrl.startsWith('https://'),
});

export const startSession = (cookies: AstroCookies, token: string) =>
  cookies.set(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MS / 1000 });

export const endSession = (cookies: AstroCookies) =>
  cookies.delete(SESSION_COOKIE, cookieOptions());
