// sitemap.xml, built on request so projects published from the CMS are listed right away.
import type { APIRoute } from 'astro';
import { SITE_URL } from '../data/site';
import { getProjects } from '../lib/projects';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async () => {
  const projects = await getProjects();
  const latest = projects.map((p) => p.updated).filter(Boolean).sort().pop();
  const urls: { loc: string; lastmod?: string; priority: string }[] = [
    { loc: SITE_URL, lastmod: latest, priority: '1.0' },
    { loc: SITE_URL + 'projects.html', lastmod: latest, priority: '0.9' },
    { loc: SITE_URL + 'services.html', priority: '0.8' },
    { loc: SITE_URL + 'about.html', priority: '0.7' },
    { loc: SITE_URL + 'contact.html', priority: '0.6' },
    ...projects.map((p) => ({ loc: `${SITE_URL}projects/${encodeURIComponent(p.slug)}.html`, lastmod: p.updated, priority: '0.8' })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600' } });
};
