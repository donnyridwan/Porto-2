import fs from 'node:fs';
import path from 'node:path';

/** Site base path, e.g. "/Porto-2/" (or "/Porto-2/preview/" for the preview build). */
export const BASE = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + '/';

/** Turn a site-relative path ("assets/x.avif", "projects.html") into a base-prefixed URL. Absolute URLs pass through. */
export const url = (p: string) => (/^(https?:|mailto:|#|\/)/.test(p) ? p : BASE + p.replace(/^\.?\//, ''));

const PUBLIC = path.join(process.cwd(), 'public');
let listing: Map<string, string[]> | null = null;

/** srcset from the size variants that exist next to an image (stem-512.avif, stem-1024.webp, ...). */
export function srcset(src: string): string | undefined {
  const m = src.match(/^(assets|uploads)\/(.+?)(\.\w+)$/);
  if (!m) return undefined;
  if (!listing) {
    listing = new Map();
    const assetsDir = path.join(PUBLIC, 'assets');
    if (fs.existsSync(assetsDir)) {
      for (const f of fs.readdirSync(assetsDir)) {
        const v = f.match(/^(.+)-(512|1024|2048)\.\w+$/);
        if (v) listing.set(v[1], [...(listing.get(v[1]) || []), f]);
      }
    }
  }
  const variants = (listing.get(m[2]) || []).sort((a, b) => parseInt(a.split('-').pop()!) - parseInt(b.split('-').pop()!));
  if (!variants.length) return undefined;
  return [...variants.map((f) => `${url('assets/' + f)} ${f.match(/-(\d+)\.\w+$/)![1]}w`), `${url(src)} 2400w`].join(', ');
}
