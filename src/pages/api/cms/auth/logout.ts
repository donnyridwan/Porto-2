import type { APIRoute } from 'astro';
import { clearCookieHeader } from '../../../../lib/auth';

export const POST: APIRoute = async () =>
  new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Set-Cookie': clearCookieHeader() },
  });
