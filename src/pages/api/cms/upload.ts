import type { APIRoute } from 'astro';
import { getSessionUser } from '../../../lib/auth';
import { uploadToCloudinary } from '../../../lib/cloudinary';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

const MAX_BYTES = 20 * 1024 * 1024;

export const POST: APIRoute = async ({ request }) => {
  if (!getSessionUser(request)) return json({ error: 'Unauthorized' }, 401);

  const formData = await request.formData().catch(() => null);
  const file = formData?.get('file');
  if (!(file instanceof File)) return json({ error: 'File tidak ditemukan.' }, 400);
  if (file.size > MAX_BYTES) return json({ error: 'File terlalu besar (maks 20 MB).' }, 400);

  const buffer = Buffer.from(await file.arrayBuffer());
  const url = await uploadToCloudinary(buffer, file.name || 'upload', file.type || 'application/octet-stream');
  return json({ url });
};
