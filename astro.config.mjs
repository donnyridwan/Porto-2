// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Served from GitHub Pages at https://donnyridwan.github.io/Porto-2/ (BASE overrides it, e.g. for the preview build).
// build.format 'file' keeps the old URLs: /projects.html, /projects/<slug>.html
export default defineConfig({
  site: 'https://donnyridwan.github.io',
  base: process.env.BASE || '/Porto-2/',
  build: { format: 'file' },
  trailingSlash: 'ignore',
  integrations: process.env.PUBLIC_NOINDEX === '1' ? [] : [sitemap()],
  devToolbar: { enabled: false },
});
