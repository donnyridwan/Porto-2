// Minimal mock of the GitHub REST endpoints the CMS uses, backed by a local folder.
// Usage: node mock-github.mjs <repo-copy-dir> [port]   (token "test-token" has push access)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(process.argv[2]);
const port = +(process.argv[3] ?? 4010);
let head = 'c0';
let n = 0;
const pendingTrees = new Map(), commits = new Map([['c0', { tree: 't0' }]]);
const log = [];

const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex');
const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
const listFiles = (dir, base = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? listFiles(path.join(dir, d.name), base + d.name + '/') : [base + d.name]);
const safe = (p) => { const f = path.resolve(root, p); if (!f.startsWith(root)) throw new Error('bad path'); return f; };

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204);
  const url = new URL(req.url, 'http://x');
  let body = '';
  for await (const c of req) body += c;
  const json = body ? JSON.parse(body) : {};
  const authed = req.headers.authorization === 'Bearer test-token';
  const p = decodeURIComponent(url.pathname);

  if (p.startsWith('/raw/')) { // raw.githubusercontent.com stand-in: /raw/site/...
    const f = safe(p.slice(5));
    if (!fs.existsSync(f)) return send(res, 404, { message: 'Not Found' });
    res.writeHead(200, { 'access-control-allow-origin': '*' }); return res.end(fs.readFileSync(f));
  }
  if (p === '/__log') return send(res, 200, log);
  const m = p.match(/^\/repos\/[^/]+\/[^/]+(\/.*)?$/);
  if (!m) return send(res, 404, { message: 'Not Found' });
  const rest = m[1] ?? '';
  const needAuth = req.method !== 'GET' || rest === '' || rest.startsWith('/git') || rest.startsWith('/actions');
  if (needAuth && !authed) return send(res, 401, { message: 'Bad credentials' });

  if (rest === '') return send(res, 200, { permissions: { push: true } });
  if (rest.startsWith('/contents/')) {
    const rel = rest.slice('/contents/'.length), f = safe(rel);
    if (req.method === 'GET') {
      if (!fs.existsSync(f)) return send(res, 404, { message: 'Not Found' });
      const buf = fs.readFileSync(f);
      return send(res, 200, { content: buf.toString('base64'), encoding: 'base64', sha: sha(buf) });
    }
    if (req.method === 'PUT') {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, Buffer.from(json.content, 'base64'));
      head = `c${++n}`; commits.set(head, { tree: `t${n}` });
      log.push({ type: 'put', path: rel, message: json.message });
      return send(res, 201, { commit: { sha: head } });
    }
  }
  if (rest === '/git/ref/heads/main') return send(res, 200, { object: { sha: head } });
  if (rest.startsWith('/git/commits/') && req.method === 'GET') return send(res, 200, { tree: { sha: commits.get(rest.split('/').pop())?.tree ?? 't0' } });
  if (rest.startsWith('/git/trees/') && req.method === 'GET') return send(res, 200, { tree: listFiles(root).map((p) => ({ path: p })) });
  if (rest === '/git/trees' && req.method === 'POST') { const id = `pt${++n}`; pendingTrees.set(id, json.tree); return send(res, 201, { sha: id }); }
  if (rest === '/git/commits' && req.method === 'POST') { const id = `c${++n}`; commits.set(id, { tree: json.tree, parents: json.parents, message: json.message }); return send(res, 201, { sha: id }); }
  if (rest === '/git/refs/heads/main' && req.method === 'PATCH') {
    const c = commits.get(json.sha);
    if (!c || c.parents?.[0] !== head) return send(res, 422, { message: 'Update is not a fast forward' });
    for (const e of pendingTrees.get(c.tree) ?? []) {
      const f = safe(e.path);
      if (e.sha === null) { if (fs.existsSync(f)) fs.unlinkSync(f); }
      else { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, e.content); }
    }
    log.push({ type: 'commit', message: c.message, files: (pendingTrees.get(c.tree) ?? []).map((e) => (e.sha === null ? '-' : '+') + e.path) });
    head = json.sha; return send(res, 200, { object: { sha: head } });
  }
  if (rest.startsWith('/actions/runs')) return send(res, 200, { workflow_runs: [{ status: 'completed', conclusion: 'success', html_url: 'https://example.invalid/run' }] });
  send(res, 404, { message: 'Not Found' });
}).listen(port, '127.0.0.1', () => console.log(`mock github on http://127.0.0.1:${port} → ${root}`));
