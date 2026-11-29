import { API_BASE, BRANCH, OWNER, REPO } from './config';

export class GitHubError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const repoUrl = (path: string) => `${API_BASE}/repos/${OWNER}/${REPO}${path}`;

async function request<T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(init.body ? { 'Content-Type': 'application/json' } : {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(repoUrl(path), { ...init, headers: { ...headers, ...(init.headers as object) }, cache: 'no-store' });
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).message || msg; } catch { /* not json */ }
    throw new GitHubError(res.status, msg);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

// ---- encoding helpers (UTF-8 safe base64) ----
export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return bytesToBase64(bytes);
}
export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function base64ToUtf8(b64: string): string {
  const bin = atob(b64.replace(/\n/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

// ---- reads ----
export interface RepoFile { text: string; sha: string }

export async function readFile(token: string | null, path: string): Promise<RepoFile | null> {
  try {
    const f = await request<{ content: string; sha: string; encoding: string; download_url: string }>(
      token, `/contents/${encodeURI(path)}?ref=${BRANCH}&t=${Date.now()}`);
    if (f.encoding === 'base64' && f.content) return { text: base64ToUtf8(f.content), sha: f.sha };
    // files > 1 MB come without inline content
    const raw = await request<{ content: string }>(token, `/git/blobs/${f.sha}`);
    return { text: base64ToUtf8(raw.content), sha: f.sha };
  } catch (e) {
    if (e instanceof GitHubError && e.status === 404) return null;
    throw e;
  }
}

export async function checkAccess(token: string): Promise<{ push: boolean }> {
  const r = await request<{ permissions?: { push?: boolean } }>(token, '');
  return { push: !!r.permissions?.push };
}

// ---- writes ----
/** Create or replace a single file (one commit). Used for uploads and the auth file. */
export async function putFile(token: string, path: string, base64: string, message: string): Promise<string> {
  let sha: string | undefined;
  try {
    const cur = await request<{ sha: string }>(token, `/contents/${encodeURI(path)}?ref=${BRANCH}`);
    sha = cur.sha;
  } catch (e) { if (!(e instanceof GitHubError && e.status === 404)) throw e; }
  const r = await request<{ commit: { sha: string } }>(token, `/contents/${encodeURI(path)}`, {
    method: 'PUT', body: JSON.stringify({ message, content: base64, branch: BRANCH, ...(sha ? { sha } : {}) }),
  });
  return r.commit.sha;
}

export interface FileChange { path: string; content: string | null } // null = delete

/** Commit several text files at once (atomic), retrying if the branch moved meanwhile. */
export async function commitFiles(token: string, changes: FileChange[], message: string): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const ref = await request<{ object: { sha: string } }>(token, `/git/ref/heads/${BRANCH}`);
    const parent = ref.object.sha;
    const parentCommit = await request<{ tree: { sha: string } }>(token, `/git/commits/${parent}`);
    const existing = new Set<string>();
    const deletions = changes.filter((c) => c.content === null);
    if (deletions.length) {
      const tree = await request<{ tree: { path: string }[] }>(token, `/git/trees/${parentCommit.tree.sha}?recursive=1`);
      tree.tree.forEach((t) => existing.add(t.path));
    }
    const entries = changes
      .filter((c) => c.content !== null || existing.has(c.path))
      .map((c) => c.content === null
        ? { path: c.path, mode: '100644', type: 'blob', sha: null }
        : { path: c.path, mode: '100644', type: 'blob', content: c.content });
    const tree = await request<{ sha: string }>(token, '/git/trees', {
      method: 'POST', body: JSON.stringify({ base_tree: parentCommit.tree.sha, tree: entries }),
    });
    const commit = await request<{ sha: string }>(token, '/git/commits', {
      method: 'POST', body: JSON.stringify({ message, tree: tree.sha, parents: [parent] }),
    });
    try {
      await request(token, `/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: commit.sha, force: false }) });
      return commit.sha;
    } catch (e) {
      if (e instanceof GitHubError && (e.status === 422 || e.status === 409) && attempt < 3) continue; // branch moved: rebuild on top
      throw e;
    }
  }
  throw new Error('Could not publish: the branch kept changing. Try again.');
}

// ---- publish status (needs "Actions: read" on the token; optional) ----
export interface RunStatus { status: string; conclusion: string | null; url: string }
export async function runForCommit(token: string, sha: string): Promise<RunStatus | null> {
  try {
    const r = await request<{ workflow_runs: { status: string; conclusion: string | null; html_url: string }[] }>(
      token, `/actions/runs?head_sha=${sha}&per_page=1`);
    const run = r.workflow_runs[0];
    return run ? { status: run.status, conclusion: run.conclusion, url: run.html_url } : null;
  } catch { return null; }
}
