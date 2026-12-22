import type { APIRoute } from 'astro';
import { env } from '@/lib/env';

export const GET: APIRoute = () =>
  new Response(
    env.noindex
      ? 'User-agent: *\nDisallow: /\n'
      : `User-agent: *\nAllow: /\nDisallow: /quan-tri\nSitemap: ${env.siteUrl}/sitemap.xml\n`,
  );
