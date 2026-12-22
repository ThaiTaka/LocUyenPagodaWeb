// @ts-check
import node from '@astrojs/node';
import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

// Astro does not load .env into process.env while evaluating this file.
// Node >= 20.12 can do it natively, so no extra dependency is needed.
try {
  process.loadEnvFile();
} catch {
  // No .env file (CI, or production where PM2 injects the environment).
}

const siteUrl = process.env.SITE_URL ?? 'http://localhost:4321';

// https://astro.build/config
export default defineConfig({
  site: siteUrl,
  // Server output; static pages opt in with `export const prerender = true`,
  // dynamic pages (forum, admin, auth, forms) render on demand.
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  // Zero JS by default; Preact islands only where interactivity is needed.
  integrations: [preact()],
  vite: {
    plugins: [tailwindcss()],
  },
  server: {
    host: process.env.HOST ?? '127.0.0.1',
    port: Number(process.env.PORT ?? 4321),
  },
  security: {
    // Behind a TLS proxy Astro sees http:// and would reject every form. src/middleware.ts checks
    // the Origin header against SITE_URL and requires a CSRF token instead.
    checkOrigin: false,
  },
});
