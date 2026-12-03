// Projects come from the CMS: content/projects.json (meta) + content/projects/<slug>.html (body exported by the
// editor) or <slug>.json (editor blocks, used until the project is saved from the editor once).
import fs from 'node:fs';
import path from 'node:path';
import { parse, HTMLElement } from 'node-html-parser';
import { url } from './paths';

export interface Project {
  slug: string; title: string; category?: string; cover?: string; client?: string; year?: string;
  industry?: string; result?: string; summary?: string; featured?: boolean;
}

const CONTENT = process.env.CONTENT_DIR || path.join(process.cwd(), 'content');   // CONTENT_DIR: build from another checkout (tests)
const LOCAL = /^(uploads|assets)\//;

export function getProjects(): Project[] {
  return JSON.parse(fs.readFileSync(path.join(CONTENT, 'projects.json'), 'utf8')).projects;
}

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

export function getBody(p: Project): string {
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
