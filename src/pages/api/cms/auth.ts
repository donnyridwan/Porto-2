import type { APIRoute } from 'astro';
import { getSessionUser } from '../../../lib/auth';
import { ensureSchema, getSql } from '../../../lib/db';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export const GET: APIRoute = async ({ request }) => {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`SELECT COUNT(*)::int AS cnt FROM cms_users`;
  const hasUser = Number(rows[0]?.cnt ?? 0) > 0;
  const username = getSessionUser(request);
  return json({ hasUser, authenticated: Boolean(username), username: username ?? null });
};
