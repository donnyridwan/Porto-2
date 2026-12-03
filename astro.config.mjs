// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Served on Vercel (BASE=/) or GitHub Pages (default /Porto-2/).
// build.format 'file' keeps the URLs: /projects.html, /projects/<slug>.html
export default defineConfig({
  site: 'https://porto-2-theta.vercel.app',
  base: process.env.BASE || '/Porto-2/',
  output: 'server',
  adapter: vercel(),
  build: { format: 'file' },
  trailingSlash: 'ignore',
  integrations: process.env.PUBLIC_NOINDEX === '1' ? [] : [sitemap()],
  devToolbar: { enabled: false },
});
