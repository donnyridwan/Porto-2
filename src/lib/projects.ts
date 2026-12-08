// Projects come from Neon Postgres (when DATABASE_URL is set) with fallback to content/projects.json.
import fs from 'node:fs';
import path from 'node:path';
import { parse, HTMLElement } from 'node-html-parser';
import { ensureSchema, getSql } from './db';
import { url } from './paths';

export interface Project {
  slug: string; title: string; category?: string; cover?: string; client?: string; year?: string;
  industry?: string; result?: string; summary?: string; featured?: boolean;
  extra?: { label: string; value: string }[];   // custom properties from the CMS
  blocks?: unknown[]; body_html?: string;
  updated?: string;   // ISO time of the last CMS publish (sitemap lastmod)
}

const CONTENT = process.env.CONTENT_DIR || path.join(process.cwd(), 'content');   // CONTENT_DIR: build from another checkout (tests)
const LOCAL = /^(uploads|assets)\//;

export async function getProjects(): Promise<Project[]> {
  if (process.env.DATABASE_URL) {
    await ensureSchema();
    const sql = getSql();
    const rows = await sql`
      SELECT slug, title, category, cover, client, year, industry, result, summary, featured, blocks, body_html, extra, updated_at
      FROM projects
      ORDER BY position ASC
    `;
    return rows.map((r) => ({
      slug: String(r.slug),
      title: String(r.title),
      category: r.category ? String(r.category) : '',
      cover: r.cover ? String(r.cover) : '',
      client: r.client ? String(r.client) : '',
      year: r.year ? String(r.year) : '',
      industry: r.industry ? String(r.industry) : '',
      result: r.result ? String(r.result) : '',
      summary: r.summary ? String(r.summary) : '',
      featured: Boolean(r.featured),
      extra: Array.isArray(r.extra) ? r.extra.map((x: any) => ({ label: String(x?.label ?? ''), value: String(x?.value ?? '') })) : [],
      blocks: Array.isArray(r.blocks) ? r.blocks : [],
      body_html: r.body_html ? String(r.body_html) : '',
      updated: r.updated_at ? new Date(r.updated_at as string).toISOString() : undefined,
    }));
  }
  return JSON.parse(fs.readFileSync(path.join(CONTENT, 'projects.json'), 'utf8')).projects;
}

/** A project's categories: the CMS stores several as "Design, Development". */
export const categoriesOf = (p: Project): string[] =>
  (p.category || '').split(',').map((c) => c.trim()).filter(Boolean);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(content: unknown): string {
  if (typeof content === 'string') return esc(content);
  return ((content as any[]) || []).map((c) => {
    if (c.type === 'link') return `<a href="${esc(c.href || '')}">${inline(c.content)}</a>`;
    let t = esc(c.text || '');
    const st = c.styles || {};
    for (const [flag, tag] of [['bold', 'strong'], ['italic', 'em'], ['underline', 'u'], ['strike', 's'], ['code', 'code']])
      if (st[flag]) t = `<${tag}>${t}</${tag}>`;
    return t;
  }).join('');
}

/** Minimal renderer for seeded blocks that were never saved from the editor (images, headings, paragraphs). */
function blocksHtml(blocks: any[]): string {
  return blocks.map((b) => {
    const pr = b.props || {};
    if (b.type === 'image' && pr.url) {
      const img = `<img src="${esc(pr.url)}" alt="${esc(pr.name || '')}">`;
      return pr.caption ? `<figure>${img}<figcaption>${esc(pr.caption)}</figcaption></figure>` : img;
    }
    if (b.type === 'heading') return `<h${pr.level || 2}>${inline(b.content)}</h${pr.level || 2}>`;
    if (b.type === 'paragraph' || !b.type) return `<p>${inline(b.content)}</p>`;
    return '';
  }).join('');
}

/** Clean the editor HTML for the site: local paths get the base, media get sensible attributes, photos get alt text. */
function clean(raw: string, title: string): string {
  const root = parse(raw.replace(/￼/g, ''), { comment: false });
  root.querySelectorAll('script, style, iframe, object').forEach((e) => e.remove());
  root.querySelectorAll('img').forEach((img) => { if (!img.getAttribute('src')) ((img.closest('figure') as HTMLElement) || img).remove(); });
  let n = 0;
  root.querySelectorAll('img, video, audio, source, a').forEach((el) => {
    const attr = el.tagName === 'A' ? 'href' : 'src';
    const v = el.getAttribute(attr);
    if (v) el.setAttribute(attr, LOCAL.test(v) ? url(v) : v);
    for (const a of ['data-url', 'data-editable', 'classname']) el.removeAttribute(a);
    if (el.tagName === 'IMG') {
      el.setAttribute('loading', 'lazy'); el.setAttribute('decoding', 'async');
      const w = el.getAttribute('width');
      if (w && /^\d+$/.test(w)) { el.setAttribute('style', `width:${w}px`); el.removeAttribute('width'); }
      else if (v && v.startsWith('assets/')) el.setAttribute('class', 'rc-crop');  // template photos keep the 4:3 frame
      const alt = el.getAttribute('alt') || '';
      n++;
      if (!alt.trim() || alt === el.getAttribute('data-name')) el.setAttribute('alt', `${title}, image ${n}`);
    }
    if (el.tagName === 'VIDEO' || el.tagName === 'AUDIO') { el.setAttribute('controls', ''); el.setAttribute('preload', 'metadata'); }
    if (el.tagName === 'VIDEO') el.setAttribute('playsinline', '');
    if (el.tagName === 'A' && el.getAttribute('data-name')) { el.setAttribute('class', 'rc-file'); el.setAttribute('download', el.getAttribute('data-name')!); }
    if (el.tagName === 'A' && /^https?:\/\//.test(el.getAttribute('href') || '')) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener'); }
  });
  root.querySelectorAll('details').forEach((d) => d.removeAttribute('open'));
  root.querySelectorAll('figure').forEach((f) => { f.removeAttribute('data-url'); f.removeAttribute('data-caption'); });
  // every top-level block is revealed on scroll by the motion script
  root.childNodes.forEach((n) => { if (n instanceof HTMLElement) n.setAttribute('data-reveal', ''); });
  // drop empty paragraphs at the end
  let last = root.lastChild as HTMLElement | null;
  while (last && last.tagName === 'P' && !last.text.trim() && !last.querySelector('img, br')) { last.remove(); last = root.lastChild as HTMLElement | null; }
  return root.toString();
}

export async function getBody(p: Project): Promise<string> {
  if (process.env.DATABASE_URL) {
    let raw = p.body_html ?? '';
    if (!raw.trim() && Array.isArray(p.blocks) && p.blocks.length) {
      raw = blocksHtml(p.blocks);
    }
    return clean(raw, p.title);
  }
  const h = path.join(CONTENT, 'projects', `${p.slug}.html`);
  const j = path.join(CONTENT, 'projects', `${p.slug}.json`);
  let raw = fs.existsSync(h) ? fs.readFileSync(h, 'utf8') : '';
  if (!raw.trim() && fs.existsSync(j)) raw = blocksHtml(JSON.parse(fs.readFileSync(j, 'utf8')));
  return clean(raw, p.title);
}

export function metaDescription(text = '', limit = 155): string {
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text;
  return text.slice(0, limit).replace(/\s+\S*$/, '').replace(/[,;:—-]+$/, '') + '…';
}
