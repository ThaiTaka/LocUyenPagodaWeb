import type { APIRoute } from 'astro';
import { LISTED_CATEGORIES, postHref } from '@/lib/categories';
import { getDb } from '@/lib/db';
import { env } from '@/lib/env';
import { allPublished } from '@/lib/services/posts';

export const GET: APIRoute = () => {
  const db = getDb();
  const paths = [
    '/',
    '/thong-tin',
    '/kinh',
    '/tinh-tam',
    '/ram-le',
    '/quan-chay',
    '/lien-he',
    ...LISTED_CATEGORIES.map((category) => `/${category}`),
    ...[...LISTED_CATEGORIES, 'kinh' as const].flatMap((category) =>
      allPublished(db, category).map(postHref),
    ),
  ];
  const urls = paths.map((path) => `<url><loc>${env.siteUrl}${path}</loc></url>`).join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
