// robots.txt: the live site is open to crawlers (not the CMS or its API); preview deploys are closed.
import type { APIRoute } from 'astro';
import { SITE_URL } from '../data/site';

export const GET: APIRoute = () => {
  const closed = process.env.VERCEL_ENV === 'preview' || import.meta.env.PUBLIC_NOINDEX === '1';
  const body = closed
    ? 'User-agent: *\nDisallow: /\n'
    : `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${SITE_URL}sitemap.xml\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' } });
};
