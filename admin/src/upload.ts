import { RAW_BASE, UPLOAD_DIR } from './config';
import { bytesToBase64, putFile } from './github';
import { slugify } from './store';

const MAX_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 2400;

async function toWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.86));
  return blob && blob.size < file.size ? blob : file;
}

/** Upload a file to public/uploads/ and return its site-relative path (e.g. "uploads/2026-11/photo-ab12.webp"). */
export async function uploadFile(token: string, file: File): Promise<string> {
  const isRaster = /^image\/(png|jpe?g|webp|bmp|avif)$/.test(file.type);
  const blob = isRaster ? await toWebp(file) : file;
  if (blob.size > MAX_BYTES) throw new Error(`File terlalu besar (maks ${MAX_BYTES / 1024 / 1024} MB).`);
  const dot = file.name.lastIndexOf('.');
  const base = slugify(dot > 0 ? file.name.slice(0, dot) : file.name).slice(0, 40);
  const ext = blob !== file ? 'webp' : (dot > 0 ? file.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : 'bin');
  const month = new Date().toISOString().slice(0, 7);
  const rel = `uploads/${month}/${base}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  await putFile(token, `${UPLOAD_DIR}/${rel.slice('uploads/'.length)}`, bytesToBase64(bytes), `CMS: upload ${file.name}`);
  return rel;
}

/** Files are stored site-relative; show them from the repository so new uploads appear before the site rebuilds. */
export function displayUrl(url: string): string {
  if (/^(uploads|assets)\//.test(url)) return `${RAW_BASE}/public/${url}`;
  return url;
}
