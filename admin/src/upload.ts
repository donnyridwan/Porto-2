import { CMS_API } from './config';

const MAX_BYTES = 20 * 1024 * 1024;
// Images are re-encoded as WebP no wider than 2400px. Only the width is capped: a tall page screenshot keeps its full
// width (capping the longest side shrank one to 448px wide). Height stays within the 16,384px canvas limit.
const MAX_WIDTH = 2400;
const MAX_HEIGHT = 16000;

async function toWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.9));
  return blob && blob.size < file.size ? blob : file;
}

/** Upload a file to Cloudinary via /api/cms/upload and return its HTTPS URL. */
export async function uploadFile(file: File): Promise<string> {
  const isRaster = /^image\/(png|jpe?g|webp|bmp|avif)$/.test(file.type);
  const blob = isRaster ? await toWebp(file) : file;
  if (blob.size > MAX_BYTES) throw new Error(`File terlalu besar (maks ${MAX_BYTES / 1024 / 1024} MB).`);

  const form = new FormData();
  const outFile = blob === file ? file : new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  form.append('file', outFile);

  const res = await fetch(`${CMS_API}/upload`, {
    method: 'POST',
    credentials: 'same-origin',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || `Upload gagal (${res.status})`);
  return String(data.url);
}

/** External URLs (Cloudinary) pass through; local paths resolve relative to site root. */
export function displayUrl(url: string): string {
  if (/^(https?:|data:|\/)/.test(url)) return url;
  if (/^(uploads|assets)\//.test(url)) return `../${url}`;
  return url;
}
