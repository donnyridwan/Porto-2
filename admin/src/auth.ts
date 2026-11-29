// Username + password login without a server.
// The GitHub token that publishes the site is encrypted with a key derived from the password
// (PBKDF2-SHA256, 600k iterations -> AES-256-GCM, username as additional data) and stored in the repo.
import { API_BASE, AUTH_PATH, BRANCH, OWNER, REPO } from './config';
import { base64ToUtf8, bytesToBase64, checkAccess, putFile, utf8ToBase64 } from './github';

export interface AuthFile { v: 1; username: string; salt: string; iv: string; data: string; iterations: number }

const ITERATIONS = 600_000;
const b64 = (u: Uint8Array) => bytesToBase64(u);
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const norm = (u: string) => u.trim().toLowerCase();

async function deriveKey(password: string, salt: Uint8Array, iterations: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Load the auth file. Read through the API (fresh) and fall back to the published copy. */
export async function loadAuthFile(): Promise<AuthFile | null> {
  try {
    const res = await fetch(`${API_BASE}/repos/${OWNER}/${REPO}/contents/${AUTH_PATH}?ref=${BRANCH}&t=${Date.now()}`,
      { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (res.status === 404) return null;
    if (res.ok) return JSON.parse(base64ToUtf8((await res.json()).content));
  } catch { /* fall through */ }
  try {
    const res = await fetch(`../cms/auth.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch { /* none */ }
  return null;
}

export async function unlock(file: AuthFile, username: string, password: string): Promise<string> {
  if (norm(username) !== norm(file.username)) throw new Error('Username atau password salah.');
  const key = await deriveKey(password, unb64(file.salt), file.iterations);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.iv), additionalData: new TextEncoder().encode(norm(file.username)) },
      key, unb64(file.data));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Username atau password salah.');
  }
}

export async function setup(token: string, username: string, password: string): Promise<void> {
  const access = await checkAccess(token).catch(() => { throw new Error('Token tidak valid atau tidak punya akses ke repo Porto-2.'); });
  if (!access.push) throw new Error('Token harus punya izin "Contents: Read and write" untuk repo Porto-2.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(norm(username)) },
    key, new TextEncoder().encode(token)));
  const file: AuthFile = { v: 1, username: username.trim(), salt: b64(salt), iv: b64(iv), data: b64(data), iterations: ITERATIONS };
  await putFile(token, AUTH_PATH, utf8ToBase64(JSON.stringify(file, null, 1) + '\n'), 'CMS: set admin login');
}

// Keep the decrypted token only for this browser tab.
const SESSION_KEY = 'cms.session';
export const session = {
  get: () => { try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; } },
  set: (t: string) => { try { sessionStorage.setItem(SESSION_KEY, t); } catch { /* private mode */ } },
  clear: () => { try { sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } },
};
