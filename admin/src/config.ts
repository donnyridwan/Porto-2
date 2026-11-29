// Repository the CMS reads from and publishes to.
export const OWNER = 'donnyridwan';
export const REPO = 'Porto-2';
export const BRANCH = 'main';
export const SITE_URL = 'https://donnyridwan.github.io/Porto-2/';

// Paths inside the repository.
export const AUTH_PATH = 'site/cms/auth.json';
export const INDEX_PATH = 'content/projects.json';
export const bodyPath = (slug: string) => `content/projects/${slug}.json`;
export const htmlPath = (slug: string) => `content/projects/${slug}.html`;
export const UPLOAD_DIR = 'site/uploads';

// Local testing can point the app at a mock GitHub API (see admin/mock-github.mjs).
const override = (key: string) => {
  try { return new URLSearchParams(location.search).get(key) || localStorage.getItem(`cms.${key}`) || ''; }
  catch { return ''; }
};
export const API_BASE = override('api') || 'https://api.github.com';
export const RAW_BASE = override('raw') || `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}`;
