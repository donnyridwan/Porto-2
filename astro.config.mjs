// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Served on Vercel at the domain root. Old *.html URLs are mapped in src/middleware.ts.
export default defineConfig({
  site: 'https://porto-2-theta.vercel.app',
  base: process.env.BASE || '/',
  output: 'server',
  adapter: vercel(),
  trailingSlash: 'ignore',
  // sitemap.xml and robots.txt are endpoints in src/pages (they list the CMS projects on request)
  devToolbar: { enabled: false },
});
