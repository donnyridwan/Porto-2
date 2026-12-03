// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Served on Vercel at the domain root. Old *.html URLs are mapped in src/middleware.ts.
export default defineConfig({
  site: 'https://porto-2-theta.vercel.app',
  base: process.env.BASE || '/',
  output: 'server',
  adapter: vercel(),
  trailingSlash: 'ignore',
  // sitemap URLs match the canonical URLs (/about.html, not /about/)
  integrations: process.env.PUBLIC_NOINDEX === '1' ? [] : [sitemap({
    serialize(item) { item.url = item.url.replace(/^(https?:\/\/[^/]+\/)(.+?)\/$/, '$1$2.html'); return item; },
  })],
  devToolbar: { enabled: false },
});
