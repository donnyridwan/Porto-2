import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthFile, loadAuthFile, session, setup, unlock } from './auth';
import { OWNER, REPO, SITE_URL } from './config';
import Editor from './editor/Editor';
import { checkAccess, runForCommit } from './github';
import {
  changeCount, draft, emptyProject, isItemDirty, Item, loadBody, loadWorkspace, Project, publish, slugify, uid, validate, type Workspace as WorkspaceData,
} from './store';
import { displayUrl, uploadFile } from './upload';

type Screen = { kind: 'loading' } | { kind: 'setup'; reset?: boolean } | { kind: 'login'; file: AuthFile } | { kind: 'app'; token: string };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'loading' });

  const boot = useCallback(async () => {
    const saved = session.get();
    if (saved) {
      try { await checkAccess(saved); setScreen({ kind: 'app', token: saved }); return; } catch { session.clear(); }
    }
    const file = await loadAuthFile();
    setScreen(file ? { kind: 'login', file } : { kind: 'setup' });
  }, []);
  useEffect(() => { boot(); }, [boot]);

  if (screen.kind === 'loading') return <div className="center-screen"><div className="spinner" /></div>;
  if (screen.kind === 'setup') return <SetupScreen reset={screen.reset} onDone={(token) => { session.set(token); setScreen({ kind: 'app', token }); }} onCancel={screen.reset ? boot : undefined} />;
  if (screen.kind === 'login') return <LoginScreen file={screen.file} onLogin={(token) => { session.set(token); setScreen({ kind: 'app', token }); }} onReset={() => setScreen({ kind: 'setup', reset: true })} />;
  return <Workspace token={screen.token} onLogout={() => { session.clear(); boot(); }} />;
}

// ---------------------------------------------------------------- auth screens
function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="center-screen">
      <div className="auth-card">
        <div className="auth-logo">Donny Rs <span>CMS</span></div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

function LoginScreen({ file, onLogin, onReset }: { file: AuthFile; onLogin: (t: string) => void; onReset: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <AuthCard title="Masuk" subtitle="Kelola project di portfolio kamu.">
      <form onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError('');
        try { onLogin(await unlock(file, username, password)); } catch (err) { setError((err as Error).message); setBusy(false); }
      }}>
        <label>Username<input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
      <button className="link-btn" onClick={onReset}>Lupa password? Atur ulang dengan token GitHub</button>
    </AuthCard>
  );
}

function SetupScreen({ reset, onDone, onCancel }: { reset?: boolean; onDone: (t: string) => void; onCancel?: () => void }) {
  const [token, setToken] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <AuthCard title={reset ? 'Atur ulang login' : 'Siapkan CMS'} subtitle="Cukup sekali. Setelah ini kamu masuk hanya dengan username dan password.">
      <ol className="steps">
        <li>Buka <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">GitHub → Fine-grained token baru</a>.</li>
        <li>Repository access: <b>Only select repositories</b> → <b>{OWNER}/{REPO}</b>.</li>
        <li>Permissions → Repository: <b>Contents: Read and write</b> (opsional: <b>Actions: Read-only</b> untuk status publish).</li>
        <li>Generate, lalu tempel token di bawah.</li>
      </ol>
      <form onSubmit={async (e) => {
        e.preventDefault(); setError('');
        if (password.length < 10) { setError('Password minimal 10 karakter.'); return; }
        if (password !== confirm) { setError('Konfirmasi password tidak sama.'); return; }
        setBusy(true);
        try { await setup(token.trim(), username, password); onDone(token.trim()); } catch (err) { setError((err as Error).message); setBusy(false); }
      }}>
        <label>Token GitHub<input value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" required autoComplete="off" spellCheck={false} /></label>
        <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /></label>
        <label>Ulangi password<input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" /></label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan & masuk'}</button>
        {onCancel && <button type="button" className="link-btn" onClick={onCancel}>Kembali ke halaman masuk</button>}
      </form>
      <p className="fineprint">Token disimpan terenkripsi dengan password kamu (AES-256, PBKDF2 600k). Gunakan password yang panjang dan unik.</p>
    </AuthCard>
  );
}

// ---------------------------------------------------------------- workspace
type PublishState = { phase: 'idle' } | { phase: 'committing' } | { phase: 'building'; sha: string; url?: string } | { phase: 'done'; sha: string } | { phase: 'queued'; sha: string } | { phase: 'error'; message: string };

function Workspace({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [ws, setWs] = useState<WorkspaceData | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);
  const [pub, setPub] = useState<PublishState>({ phase: 'idle' });
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const remote = await loadWorkspace(token);
        const local = draft.load();
        const ws = local && changeCount(local) > 0 ? local : remote;
        if (ws === local) setRestored(true);
        setWs(ws); setActiveId(ws.items[0]?.id ?? null);
      } catch (e) { setError((e as Error).message); }
    })();
  }, [token]);

  useEffect(() => { if (ws) { changeCount(ws) ? draft.save(ws) : draft.clear(); } }, [ws]);

  const active = ws?.items.find((i) => i.id === activeId) ?? null;

  // lazy-load the body of the open project
  useEffect(() => {
    if (!active || active.body || !active.originalSlug) return;
    const id = active.id, slug = active.originalSlug;
    loadBody(token, slug).then((body) => setWs((w) => w && ({ ...w, items: w.items.map((i) => (i.id === id && !i.body ? { ...i, body } : i)) })))
      .catch((e) => setError((e as Error).message));
  }, [active, token]);

  const update = (id: string, fn: (i: Item) => Item) => setWs((w) => w && ({ ...w, items: w.items.map((i) => (i.id === id ? fn(i) : i)) }));
  const upload = useCallback((file: File) => uploadFile(token, file), [token]);

  if (error) return <div className="center-screen"><div className="auth-card"><h1>Gagal memuat</h1><p className="error">{error}</p><button className="btn" onClick={() => location.reload()}>Coba lagi</button></div></div>;
  if (!ws) return <div className="center-screen"><div className="spinner" /></div>;

  const count = changeCount(ws);
  const addProject = () => {
    const taken = new Set(ws.items.map((i) => i.data.slug));
    let n = 1; while (taken.has(emptyProject(n).slug)) n++;
    const it: Item = { id: uid(), originalSlug: null, data: emptyProject(n), body: { blocks: [], html: '' }, bodyDirty: true };
    setWs({ ...ws, items: [...ws.items, it] }); setActiveId(it.id);
  };
  const removeProject = (it: Item) => {
    if (!confirm(`Hapus project "${it.data.title}"? Halaman dan kartunya akan hilang setelah Publish.`)) return;
    const items = ws.items.filter((i) => i.id !== it.id);
    setWs({ ...ws, items, deleted: it.originalSlug ? [...ws.deleted, it.originalSlug] : ws.deleted });
    if (activeId === it.id) setActiveId(items[0]?.id ?? null);
  };
  const move = (from: number, to: number) => {
    const items = [...ws.items]; const [it] = items.splice(from, 1); items.splice(to, 0, it); setWs({ ...ws, items });
  };
  const discard = async () => {
    if (!confirm('Buang semua perubahan yang belum dipublish?')) return;
    draft.clear(); const remote = await loadWorkspace(token); setWs(remote); setActiveId(remote.items[0]?.id ?? null); setRestored(false);
  };
  const doPublish = async () => {
    const errs = validate(ws); setErrors(errs); if (errs.length) return;
    setPub({ phase: 'committing' });
    try {
      const names = ws.items.filter((i) => isItemDirty(ws, i)).map((i) => i.data.title);
      const msg = `CMS: ${names.length ? `update ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}` : ws.deleted.length ? 'delete projects' : 'reorder projects'}`;
      const { sha, ws: next } = await publish(token, ws, msg);
      // keep loaded bodies, mark everything clean
      setWs(next); draft.clear(); setRestored(false);
      setPub({ phase: 'building', sha });
    } catch (e) { setPub({ phase: 'error', message: (e as Error).message }); }
  };

  return (
    <div className="layout">
      <Sidebar ws={ws} activeId={activeId} onSelect={setActiveId} onAdd={addProject} onRemove={removeProject} onMove={move} onLogout={onLogout} />
      <main className="main">
        <header className="topbar">
          <div className="crumbs"><span className="muted">Projects</span><span className="muted">/</span><span>{active?.data.title || '—'}</span></div>
          <div className="top-actions">
            {count > 0 ? <span className="status dirty">{count} perubahan belum dipublish</span> : <span className="status">Semua tersimpan</span>}
            {count > 0 && <button className="btn ghost" onClick={discard}>Buang</button>}
            {active?.originalSlug && <a className="btn ghost" href={`${SITE_URL}projects/${active.originalSlug}.html`} target="_blank" rel="noreferrer">Lihat ↗</a>}
            <button className="btn primary" disabled={count === 0 || pub.phase === 'committing'} onClick={doPublish}>{pub.phase === 'committing' ? 'Publishing…' : 'Publish'}</button>
          </div>
        </header>
        {restored && <div className="banner">Draft yang belum dipublish dipulihkan dari browser ini. <button className="link-btn" onClick={() => setRestored(false)}>Tutup</button></div>}
        {errors.length > 0 && <div className="banner error-banner"><b>Belum bisa publish:</b><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul><button className="link-btn" onClick={() => setErrors([])}>Tutup</button></div>}
        {active ? (
          <ProjectPage key={active.id} item={active} items={ws.items}
            onMeta={(data) => update(active.id, (i) => ({ ...i, data }))}
            onBody={(blocks, html) => update(active.id, (i) => ({ ...i, body: { blocks, html }, bodyDirty: true }))}
            upload={upload} />
        ) : <div className="empty">Belum ada project. <button className="link-btn" onClick={addProject}>Buat project baru</button></div>}
      </main>
      <PublishToast state={pub} token={token} onClose={() => setPub({ phase: 'idle' })} onUpdate={setPub} />
    </div>
  );
}

function Sidebar({ ws, activeId, onSelect, onAdd, onRemove, onMove, onLogout }: {
  ws: WorkspaceData; activeId: string | null; onSelect: (id: string) => void; onAdd: () => void; onRemove: (i: Item) => void; onMove: (a: number, b: number) => void; onLogout: () => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  return (
    <aside className="sidebar" onClick={() => setMenu(null)}>
      <div className="side-brand"><span className="side-avatar">D</span>Donny Rs <span className="muted">CMS</span></div>
      <div className="side-section">
        <div className="side-label"><span>Projects</span><button className="icon-btn" title="Project baru" onClick={onAdd}>＋</button></div>
        {ws.items.map((it, idx) => (
          <div key={it.id}
            className={`side-item${it.id === activeId ? ' active' : ''}${over === idx && drag !== null && drag !== idx ? ' drop' : ''}`}
            draggable onDragStart={() => setDrag(idx)} onDragEnd={() => { setDrag(null); setOver(null); }}
            onDragOver={(e) => { e.preventDefault(); setOver(idx); }}
            onDrop={(e) => { e.preventDefault(); if (drag !== null && drag !== idx) onMove(drag, idx); setDrag(null); setOver(null); }}
            onClick={() => onSelect(it.id)}>
            <span className="drag-dot" title="Seret untuk mengurutkan">⋮⋮</span>
            <span className="side-thumb" style={it.data.cover ? { backgroundImage: `url("${displayUrl(it.data.cover)}")` } : undefined} />
            <span className="side-title">{it.data.title || 'Untitled'}</span>
            {isItemDirty(ws, it) && <span className="dot" title="Belum dipublish" />}
            {!it.data.featured && <span className="tag" title="Tidak tampil di Home">hidden</span>}
            <button className="icon-btn more" onClick={(e) => { e.stopPropagation(); setMenu(menu === it.id ? null : it.id); }}>⋯</button>
            {menu === it.id && (
              <div className="menu" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => { setMenu(null); onRemove(it); }} className="danger">Hapus project</button>
              </div>
            )}
          </div>
        ))}
        <button className="side-add" onClick={onAdd}>＋ Project baru</button>
      </div>
      <div className="side-foot">
        <a href={SITE_URL} target="_blank" rel="noreferrer">Buka website ↗</a>
        <button className="link-btn" onClick={onLogout}>Keluar</button>
      </div>
    </aside>
  );
}

const FIELDS: { key: keyof Project; label: string; icon: string; placeholder: string; multiline?: boolean }[] = [
  { key: 'category', label: 'Kategori', icon: '🏷️', placeholder: 'mis. SaaS / Product Design' },
  { key: 'client', label: 'Client', icon: '🏢', placeholder: 'Nama client atau perusahaan' },
  { key: 'year', label: 'Year', icon: '📅', placeholder: '2025' },
  { key: 'industry', label: 'Industry', icon: '🧭', placeholder: 'mis. Fintech' },
  { key: 'result', label: 'Result', icon: '📈', placeholder: 'mis. +20% retention' },
  { key: 'summary', label: 'Ringkasan', icon: '📝', placeholder: 'Paragraf singkat di kolom kiri halaman project', multiline: true },
];

function ProjectPage({ item, items, onMeta, onBody, upload }: {
  item: Item; items: Item[]; onMeta: (p: Project) => void; onBody: (blocks: unknown[], html: string) => void; upload: (f: File) => Promise<string>;
}) {
  const p = item.data;
  const set = <K extends keyof Project>(k: K, v: Project[K]) => onMeta({ ...p, [k]: v });
  const slugLocked = useRef(item.originalSlug !== null || p.slug !== emptySlug(p.slug));
  const [coverBusy, setCoverBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const slugTaken = items.some((i) => i.id !== item.id && i.data.slug === p.slug);
  const initialBlocks = useMemo(() => item.body?.blocks ?? [], [item.body === null]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="page">
      <div className={`cover${p.cover ? '' : ' empty'}`} style={p.cover ? { backgroundImage: `url("${displayUrl(p.cover)}")` } : undefined}>
        <div className="cover-actions">
          <button className="btn small" disabled={coverBusy} onClick={() => fileRef.current?.click()}>{coverBusy ? 'Mengunggah…' : p.cover ? 'Ganti cover' : '＋ Tambah cover'}</button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
          setCoverBusy(true); try { set('cover', await upload(f)); } catch (err) { alert((err as Error).message); } finally { setCoverBusy(false); }
        }} />
      </div>
      <div className="page-inner">
        <TitleInput value={p.title} onChange={(title) => onMeta({ ...p, title, slug: slugLocked.current ? p.slug : slugify(title) })} />
        <div className="props">
          {FIELDS.map((f) => (
            <div className="prop" key={f.key}>
              <div className="prop-label"><span>{f.icon}</span>{f.label}</div>
              {f.multiline
                ? <AutoTextarea className="prop-input" value={String(p[f.key])} placeholder={f.placeholder} onChange={(v) => set(f.key, v as never)} />
                : <input className="prop-input" value={String(p[f.key])} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value as never)} />}
            </div>
          ))}
          <div className="prop">
            <div className="prop-label"><span>🏠</span>Tampil di Home</div>
            <label className="switch"><input type="checkbox" checked={p.featured} onChange={(e) => set('featured', e.target.checked)} /><span /> <em className="muted">{p.featured ? 'Ya' : 'Tidak (hanya di halaman Projects)'}</em></label>
          </div>
          <div className="prop">
            <div className="prop-label"><span>🔗</span>URL</div>
            <div className="slug-field">
              <span className="muted">/projects/</span>
              <input className={`prop-input${slugTaken ? ' invalid' : ''}`} value={p.slug} onChange={(e) => { slugLocked.current = true; set('slug', slugify(e.target.value) || e.target.value); }} />
              <span className="muted">.html</span>
            </div>
          </div>
        </div>
        <div className="divider" />
        {item.body ? (
          <Editor key={item.id} initialBlocks={initialBlocks} onChange={onBody} upload={upload} />
        ) : <div className="loading-line"><div className="spinner small" /> Memuat konten…</div>}
      </div>
    </div>
  );
}
const emptySlug = (s: string) => (s.startsWith('untitled-project') ? s : '');

function TitleInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <AutoTextarea className="title-input" value={value} placeholder="Untitled" onChange={(v) => onChange(v.replace(/\n/g, ' '))} />;
}

function AutoTextarea({ value, onChange, className, placeholder }: { value: string; onChange: (v: string) => void; className: string; placeholder?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }, [value]);
  return <textarea ref={ref} rows={1} className={className} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

function PublishToast({ state, token, onClose, onUpdate }: { state: PublishState; token: string; onClose: () => void; onUpdate: (s: PublishState) => void }) {
  useEffect(() => {
    if (state.phase !== 'building') return;
    let stop = false; let tries = 0;
    const tick = async () => {
      if (stop) return;
      const run = await runForCommit(token, state.sha);
      if (stop) return;
      tries++;
      if (run?.status === 'completed') { onUpdate(run.conclusion === 'success' ? { phase: 'done', sha: state.sha } : { phase: 'error', message: `Build gagal (${run.conclusion}). Lihat detail di GitHub Actions.` }); return; }
      if (!run && tries >= 4) { onUpdate({ phase: 'queued', sha: state.sha }); return; } // token without "Actions: read"
      if (run && run.url !== state.url) onUpdate({ ...state, url: run.url });
      if (tries > 60) { onUpdate({ phase: 'queued', sha: state.sha }); return; } // ~5 min
      setTimeout(tick, 5000);
    };
    const t = setTimeout(tick, 4000);
    return () => { stop = true; clearTimeout(t); };
  }, [state, token, onUpdate]);

  if (state.phase === 'idle' || state.phase === 'committing') return null;
  return (
    <div className={`toast ${state.phase}`}>
      {state.phase === 'building' && <><div className="spinner small" /> <div><b>Tersimpan.</b> Website sedang dibangun ulang (±1–2 menit)…{state.url && <> <a href={state.url} target="_blank" rel="noreferrer">detail</a></>}</div></>}
      {state.phase === 'done' && <><span>✅</span><div><b>Selesai dibangun.</b> Website ter-update dalam ±1 menit. <a href={SITE_URL} target="_blank" rel="noreferrer">Buka website ↗</a></div></>}
      {state.phase === 'queued' && <><span>✅</span><div><b>Tersimpan.</b> Website ter-update otomatis dalam ±2 menit. <a href={SITE_URL} target="_blank" rel="noreferrer">Buka website ↗</a></div></>}
      {state.phase === 'error' && <><span>⚠️</span><div><b>Publish gagal.</b> {state.message}</div></>}
      <button className="icon-btn" onClick={onClose}>✕</button>
    </div>
  );
}
