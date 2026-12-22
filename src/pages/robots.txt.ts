import type { APIRoute } from 'astro';

export const prerender = true;

export const GET: APIRoute = () => {
  const blocked = process.env.SITE_NOINDEX !== 'false';
  return new Response(`User-agent: *\n${blocked ? 'Disallow: /' : 'Allow: /'}\n`);
};
