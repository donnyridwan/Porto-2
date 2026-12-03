import type { APIRoute } from 'astro';
import { sessionCookieHeader, verifyPassword } from '../../../../lib/auth';
import { ensureSchema, getSql } from '../../../../lib/db';

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });

export const POST: APIRoute = async ({ request }) => {
  await ensureSchema();
  const body = await request.json().catch(() => null);
  const username = String(body?.username || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!username || !password) return json({ error: 'Username dan password wajib diisi.' }, 400);

  const sql = getSql();
  const rows = await sql`SELECT username, password_hash, salt FROM cms_users WHERE username = ${username} LIMIT 1`;
  const user = rows[0];
  if (!user || !verifyPassword(password, String(user.salt), String(user.password_hash))) {
    return json({ error: 'Username atau password salah.' }, 401);
  }

  return json({ ok: true, username: String(user.username) }, 200, {
    'Set-Cookie': sessionCookieHeader(String(user.username)),
  });
};
