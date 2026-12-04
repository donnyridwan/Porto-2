import { CMS_API } from './config';

/** A property added in the CMS beside the built-in ones, e.g. { label: 'Figma', value: 'https://figma.com/…' }. */
export interface ExtraProp { label: string; value: string }
export interface Project {
  slug: string; title: string; category: string; client: string; year: string;
  industry: string; result: string; summary: string; cover: string; featured: boolean;
  extra: ExtraProp[];
}
export interface Body { blocks: unknown[]; html: string }
export interface Item {
  id: string;
  originalSlug: string | null;
  data: Project;
  body: Body | null;
  bodyDirty: boolean;
}
export interface Workspace { items: Item[]; base: string; deleted: string[] }

export const emptyProject = (n: number): Project => ({
  slug: `untitled-project${n > 1 ? `-${n}` : ''}`, title: 'Untitled project', category: '', client: '', year: String(new Date().getFullYear()),
  industry: '', result: '', summary: '', cover: '', featured: true, extra: [],
});

export const uid = () => Math.random().toString(36).slice(2, 10);
export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';

const serialize = (items: Item[]) => JSON.stringify({ projects: items.map((i) => i.data) }, null, 2) + '\n';

interface DbProject extends Project {
  blocks?: unknown[];
  body_html?: string;
}

export async function loadWorkspace(): Promise<Workspace> {
  const res = await fetch(`${CMS_API}/projects`, { credentials: 'same-origin', cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Gagal memuat project (${res.status})`);
  const rows: DbProject[] = data.projects || [];
  const items: Item[] = rows.map((r) => ({
    id: uid(),
    originalSlug: r.slug,
    data: {
      slug: r.slug,
      title: r.title,
      category: r.category || '',
      client: r.client || '',
      year: r.year || '',
      industry: r.industry || '',
      result: r.result || '',
      summary: r.summary || '',
      cover: r.cover || '',
      featured: Boolean(r.featured),
      extra: Array.isArray(r.extra) ? r.extra.map((x) => ({ label: String(x?.label ?? ''), value: String(x?.value ?? '') })) : [],
    },
    body: { blocks: Array.isArray(r.blocks) ? r.blocks : [], html: r.body_html || '' },
    bodyDirty: false,
  }));
  return { items, base: serialize(items), deleted: [] };
}

export function isIndexDirty(ws: Workspace) { return serialize(ws.items) !== ws.base; }
export function isItemDirty(ws: Workspace, it: Item) {
  if (it.bodyDirty || it.originalSlug !== it.data.slug) return true;
  const base = JSON.parse(ws.base).projects as Project[];
  const orig = base.find((p) => p.slug === it.originalSlug);
  return !orig || JSON.stringify(orig) !== JSON.stringify(it.data);
}
export function changeCount(ws: Workspace) {
  return ws.items.filter((i) => isItemDirty(ws, i)).length + ws.deleted.length + (isIndexDirty(ws) && !ws.items.some((i) => isItemDirty(ws, i)) && !ws.deleted.length ? 1 : 0);
}

export function validate(ws: Workspace): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const it of ws.items) {
    const p = it.data, name = p.title || p.slug;
    if (!p.title.trim()) errors.push(`Project "${p.slug}" belum punya judul.`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug)) errors.push(`Slug "${p.slug}" hanya boleh huruf kecil, angka, dan tanda "-".`);
    if (seen.has(p.slug)) errors.push(`Slug "${p.slug}" dipakai lebih dari satu project.`);
    seen.add(p.slug);
    if (!p.cover) errors.push(`"${name}" belum punya cover (dipakai di kartu project).`);
  }
  if (!ws.items.length) errors.push('Minimal harus ada satu project.');
  return errors;
}

export async function publish(ws: Workspace): Promise<Workspace> {
  const res = await fetch(`${CMS_API}/projects`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: ws.items.map((i) => ({
        originalSlug: i.originalSlug,
        data: i.data,
        body: i.bodyDirty || i.originalSlug === null ? i.body : null,
      })),
      deleted: ws.deleted,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Gagal menyimpan (${res.status})`);
  const items = ws.items.map((i) => ({ ...i, originalSlug: i.data.slug, bodyDirty: false }));
  return { items, base: serialize(items), deleted: [] };
}

const DRAFT_KEY = 'cms.draft.v1';
export const draft = {
  save(ws: Workspace) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(ws)); } catch { /* quota */ } },
  load(): Workspace | null {
    try {
      const s = localStorage.getItem(DRAFT_KEY);
      if (!s) return null;
      const ws = JSON.parse(s) as Workspace;
      ws.items.forEach((i) => { if (!Array.isArray(i.data.extra)) i.data.extra = []; });   // drafts saved before custom properties
      return ws;
    } catch { return null; }
  },
  clear() { try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } },
};
