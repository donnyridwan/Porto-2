import { bodyPath, htmlPath, INDEX_PATH } from './config';
import { commitFiles, FileChange, readFile } from './github';

export interface Project {
  slug: string; title: string; category: string; client: string; year: string;
  industry: string; result: string; summary: string; cover: string; featured: boolean;
}
export interface Body { blocks: unknown[]; html: string }
export interface Item {
  id: string;                 // stable id inside the CMS session
  originalSlug: string | null; // slug in the repo (null = new project)
  data: Project;
  body: Body | null;          // null until loaded
  bodyDirty: boolean;
}
export interface Workspace { items: Item[]; base: string; deleted: string[] }

export const emptyProject = (n: number): Project => ({
  slug: `untitled-project${n > 1 ? `-${n}` : ''}`, title: 'Untitled project', category: '', client: '', year: String(new Date().getFullYear()),
  industry: '', result: '', summary: '', cover: '', featured: true,
});

export const uid = () => Math.random().toString(36).slice(2, 10);
export const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';

const serialize = (items: Item[]) => JSON.stringify({ projects: items.map((i) => i.data) }, null, 2) + '\n';

export async function loadWorkspace(token: string): Promise<Workspace> {
  const f = await readFile(token, INDEX_PATH);
  const projects: Project[] = f ? JSON.parse(f.text).projects : [];
  const items = projects.map((p) => ({ id: uid(), originalSlug: p.slug, data: p, body: null, bodyDirty: false }));
  return { items, base: serialize(items), deleted: [] };
}

export async function loadBody(token: string, slug: string): Promise<Body> {
  const [json, html] = await Promise.all([readFile(token, bodyPath(slug)), readFile(token, htmlPath(slug))]);
  return { blocks: json ? JSON.parse(json.text) : [], html: html?.text ?? '' };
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

/** Build the file changes for a publish. Loads untouched bodies of renamed projects first. */
export async function buildChanges(token: string, ws: Workspace): Promise<FileChange[]> {
  const changes: FileChange[] = [];
  const written = new Set<string>();
  for (const it of ws.items) {
    const renamed = it.originalSlug !== null && it.originalSlug !== it.data.slug;
    if (!(it.bodyDirty || renamed || it.originalSlug === null)) continue;
    const body = it.body ?? (it.originalSlug ? await loadBody(token, it.originalSlug) : { blocks: [], html: '' });
    changes.push({ path: bodyPath(it.data.slug), content: JSON.stringify(body.blocks, null, 1) + '\n' });
    changes.push({ path: htmlPath(it.data.slug), content: body.html });
    written.add(it.data.slug);
  }
  const removed = [...ws.deleted, ...ws.items.filter((i) => i.originalSlug && i.originalSlug !== i.data.slug).map((i) => i.originalSlug!)];
  for (const slug of removed) {
    if (written.has(slug)) continue;
    changes.push({ path: bodyPath(slug), content: null }, { path: htmlPath(slug), content: null });
  }
  changes.push({ path: INDEX_PATH, content: serialize(ws.items) });
  return changes;
}

export async function publish(token: string, ws: Workspace, message: string): Promise<{ sha: string; ws: Workspace }> {
  const changes = await buildChanges(token, ws);
  const sha = await commitFiles(token, changes, message);
  const items = ws.items.map((i) => ({ ...i, originalSlug: i.data.slug, bodyDirty: false }));
  return { sha, ws: { items, base: serialize(items), deleted: [] } };
}

// ---- local draft (survives reloads until published) ----
const DRAFT_KEY = 'cms.draft.v1';
export const draft = {
  save(ws: Workspace) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(ws)); } catch { /* quota */ } },
  load(): Workspace | null { try { const s = localStorage.getItem(DRAFT_KEY); return s ? JSON.parse(s) : null; } catch { return null; } },
  clear() { try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } },
};
