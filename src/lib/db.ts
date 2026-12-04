import { neon } from '@neondatabase/serverless';

export function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not configured');
  return neon(url);
}

let schemaReady: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS projects (
          slug TEXT PRIMARY KEY,
          position INTEGER NOT NULL DEFAULT 0,
          title TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT '',
          cover TEXT NOT NULL DEFAULT '',
          client TEXT NOT NULL DEFAULT '',
          year TEXT NOT NULL DEFAULT '',
          industry TEXT NOT NULL DEFAULT '',
          result TEXT NOT NULL DEFAULT '',
          summary TEXT NOT NULL DEFAULT '',
          featured BOOLEAN NOT NULL DEFAULT false,
          blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
          body_html TEXT NOT NULL DEFAULT '',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS cms_users (
          id SERIAL PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          salt TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `;
      // custom properties added in the CMS ("Figma", "Live website", ...): [{ label, value }]
      await sql`ALTER TABLE projects ADD COLUMN IF NOT EXISTS extra JSONB NOT NULL DEFAULT '[]'::jsonb`;
    })().catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}
