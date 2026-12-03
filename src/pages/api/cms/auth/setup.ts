import type { APIRoute } from 'astro';
import { hashPassword, sessionCookieHeader } from '../../../../lib/auth';
import { ensureSchema, getSql } from '../../../../lib/db';

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });

export const POST: APIRoute = async ({ request }) => {
  await ensureSchema();
  const sql = getSql();
  const existing = await sql`SELECT COUNT(*)::int AS cnt FROM cms_users`;
  if (Number(existing[0]?.cnt ?? 0) > 0) {
    return json({ error: 'Admin sudah terdaftar. Silakan masuk dengan username & password.' }, 403);
  }

  const body = await request.json().catch(() => null);
  const username = String(body?.username || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!username || username.length < 2) return json({ error: 'Username minimal 2 karakter.' }, 400);
  if (password.length < 8) return json({ error: 'Password minimal 8 karakter.' }, 400);

  const { salt, hash } = hashPassword(password);
  await sql`INSERT INTO cms_users (username, password_hash, salt) VALUES (${username}, ${hash}, ${salt})`;

  return json({ ok: true, username }, 200, { 'Set-Cookie': sessionCookieHeader(username) });
};
