// robots.txt: the live domain is open to crawlers (not the CMS or its API); previews and *.vercel.app addresses are closed.
import type { APIRoute } from 'astro';
import { SITE_URL } from '../data/site';

export const GET: APIRoute = ({ url }) => {
  const closed = process.env.VERCEL_ENV === 'preview' || import.meta.env.PUBLIC_NOINDEX === '1'
    || (process.env.VERCEL === '1' && url.host !== new URL(SITE_URL).host);
  const body = closed
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${SITE_URL}sitemap.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' } });
};
