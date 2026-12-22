import type { APIRoute } from 'astro';
import { getDb } from '@/lib/db';
import { logout } from '@/lib/services/users';
import { SESSION_COOKIE } from '@/lib/web/security';
import { endSession } from '@/lib/web/session';

// POST only (with CSRF, via the middleware): a link from another site cannot sign anyone out.
export const POST: APIRoute = ({ cookies, redirect }) => {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token) logout(getDb(), token);
  endSession(cookies);
  return redirect('/', 303);
};

export const GET: APIRoute = ({ redirect }) => redirect('/', 302);
