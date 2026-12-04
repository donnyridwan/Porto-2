import type { APIRoute } from 'astro';
import { getSessionUser } from '../../../lib/auth';
import { ensureSchema, getSql } from '../../../lib/db';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const GET: APIRoute = async ({ request }) => {
  if (!getSessionUser(request)) return json({ error: 'Unauthorized' }, 401);
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    SELECT slug, title, category, cover, client, year, industry, result, summary, featured, blocks, body_html, extra
    FROM projects
    ORDER BY position ASC
  `;
  return json({ projects: rows });
};

interface SaveItem {
  originalSlug?: string | null;
  data: {
    slug: string;
    title: string;
    category?: string;
    cover?: string;
    client?: string;
    year?: string;
    industry?: string;
    result?: string;
    summary?: string;
    featured?: boolean;
    extra?: { label?: string; value?: string }[];
  };
  body?: { blocks?: unknown[]; html?: string } | null;
}

export const POST: APIRoute = async ({ request }) => {
  if (!getSessionUser(request)) return json({ error: 'Unauthorized' }, 401);
  await ensureSchema();
  const payload = await request.json().catch(() => null);
  const items: SaveItem[] = Array.isArray(payload?.items) ? payload.items : [];
  const deleted: string[] = Array.isArray(payload?.deleted) ? payload.deleted : [];
  if (!items.length) return json({ error: 'Minimal harus ada satu project.' }, 400);

  const sql = getSql();
  const activeSlugs = new Set(items.map((i) => i.data.slug));

  // Delete explicitly removed or renamed-away slugs first (without touching active slugs)
  const toDelete = [
    ...deleted,
    ...items.filter((i) => i.originalSlug && i.originalSlug !== i.data.slug).map((i) => i.originalSlug!),
  ].filter((s) => !activeSlugs.has(s));

  for (const slug of toDelete) {
    await sql`DELETE FROM projects WHERE slug = ${slug}`;
  }

  for (let idx = 0; idx < items.length; idx++) {
    const it = items[idx];
    const d = it.data;
    // custom properties: keep rows that have a name or a value, trimmed, at most 20
    const extra = JSON.stringify((Array.isArray(d.extra) ? d.extra : [])
      .map((x) => ({ label: String(x?.label ?? '').trim().slice(0, 60), value: String(x?.value ?? '').trim().slice(0, 500) }))
      .filter((x) => x.label || x.value).slice(0, 20));
    if (it.body) {
      await sql`
        INSERT INTO projects (slug, position, title, category, cover, client, year, industry, result, summary, featured, extra, blocks, body_html, updated_at)
        VALUES (
          ${d.slug}, ${idx}, ${d.title}, ${d.category || ''}, ${d.cover || ''}, ${d.client || ''},
          ${d.year || ''}, ${d.industry || ''}, ${d.result || ''}, ${d.summary || ''}, ${Boolean(d.featured)}, ${extra}::jsonb,
          ${JSON.stringify(it.body.blocks ?? [])}::jsonb, ${it.body.html ?? ''}, now()
        )
        ON CONFLICT (slug) DO UPDATE SET
          position = EXCLUDED.position,
          title = EXCLUDED.title,
          category = EXCLUDED.category,
          cover = EXCLUDED.cover,
          client = EXCLUDED.client,
          year = EXCLUDED.year,
          industry = EXCLUDED.industry,
          result = EXCLUDED.result,
          summary = EXCLUDED.summary,
          featured = EXCLUDED.featured,
          extra = EXCLUDED.extra,
          blocks = EXCLUDED.blocks,
          body_html = EXCLUDED.body_html,
          updated_at = now()
      `;
    } else {
      await sql`
        INSERT INTO projects (slug, position, title, category, cover, client, year, industry, result, summary, featured, extra, updated_at)
        VALUES (
          ${d.slug}, ${idx}, ${d.title}, ${d.category || ''}, ${d.cover || ''}, ${d.client || ''},
          ${d.year || ''}, ${d.industry || ''}, ${d.result || ''}, ${d.summary || ''}, ${Boolean(d.featured)}, ${extra}::jsonb, now()
        )
        ON CONFLICT (slug) DO UPDATE SET
          position = EXCLUDED.position,
          title = EXCLUDED.title,
          category = EXCLUDED.category,
          cover = EXCLUDED.cover,
          client = EXCLUDED.client,
          year = EXCLUDED.year,
          industry = EXCLUDED.industry,
          result = EXCLUDED.result,
          summary = EXCLUDED.summary,
          featured = EXCLUDED.featured,
          extra = EXCLUDED.extra,
          updated_at = now()
      `;
    }
  }

  return json({ ok: true, count: items.length });
};
