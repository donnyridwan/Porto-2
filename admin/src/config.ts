// Repository the CMS reads from and publishes to.
export const OWNER = 'donnyridwan';
export const REPO = 'Porto-2';
// The preview build (branch astro) sets VITE_CMS_BRANCH / VITE_SITE_URL so it edits that branch, not the live site.
export const BRANCH: string = import.meta.env.VITE_CMS_BRANCH || 'main';
export const SITE_URL: string = import.meta.env.VITE_SITE_URL || 'https://donnyridwan.github.io/Porto-2/';

// Paths inside the repository.
export const AUTH_PATH = 'cms/auth.json';            // encrypted login, kept out of the published site
export const INDEX_PATH = 'content/projects.json';
export const bodyPath = (slug: string) => `content/projects/${slug}.json`;
export const htmlPath = (slug: string) => `content/projects/${slug}.html`;
export const UPLOAD_DIR = 'public/uploads';          // Astro copies public/ into the site as-is

// Local testing can point the app at a mock GitHub API (see admin/mock-github.mjs).
const override = (key: string) => {
  try { return new URLSearchParams(location.search).get(key) || localStorage.getItem(`cms.${key}`) || ''; }
  catch { return ''; }
};
export const API_BASE = override('api') || 'https://api.github.com';
export const RAW_BASE = override('raw') || `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}`;
