import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getAuthStatus, loginAdmin, logoutAdmin, setupAdmin } from './auth';
import { SITE_URL } from './config';
import Editor from './editor/Editor';
import {
  changeCount, draft, emptyProject, type ExtraProp, isItemDirty, Item, loadWorkspace, Project, publish, slugify, uid, validate, type Workspace as WorkspaceData,
} from './store';
import { displayUrl, uploadFile } from './upload';

type Screen = { kind: 'loading' } | { kind: 'setup' } | { kind: 'login' } | { kind: 'app'; username: string };

export default function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'loading' });

  const boot = useCallback(async () => {
    try {
      const status = await getAuthStatus();
      if (status.authenticated && status.username) {
        setScreen({ kind: 'app', username: status.username });
      } else {
        setScreen(status.hasUser ? { kind: 'login' } : { kind: 'setup' });
      }
    } catch {
      setScreen({ kind: 'login' });
    }
  }, []);
  useEffect(() => { boot(); }, [boot]);

  if (screen.kind === 'loading') return <div className="center-screen"><div className="spinner" /></div>;
  if (screen.kind === 'setup') return <SetupScreen onDone={(username) => setScreen({ kind: 'app', username })} />;
  if (screen.kind === 'login') return <LoginScreen onLogin={(username) => setScreen({ kind: 'app', username })} />;
  return <Workspace onLogout={async () => { await logoutAdmin().catch(() => {}); boot(); }} />;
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

function LoginScreen({ onLogin }: { onLogin: (username: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <AuthCard title="Masuk" subtitle="Kelola project di portfolio kamu.">
      <form onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError('');
        try {
          const res = await loginAdmin(username, password);
          onLogin(res.username);
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}>
        <label>Username<input autoFocus autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
    </AuthCard>
  );
}

function SetupScreen({ onDone }: { onDone: (username: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <AuthCard title="Siapkan CMS" subtitle="Buat akun admin untuk mengelola project di Neon & Cloudinary.">
      <form onSubmit={async (e) => {
        e.preventDefault(); setError('');
        if (password.length < 8) { setError('Password minimal 8 karakter.'); return; }
        if (password !== confirm) { setError('Konfirmasi password tidak sama.'); return; }
        setBusy(true);
        try {
          const res = await setupAdmin(username, password);
          onDone(res.username);
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}>
        <label>Username<input autoFocus value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /></label>
        <label>Ulangi password<input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required autoComplete="new-password" /></label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan & masuk'}</button>
      </form>
    </AuthCard>
  );
}

// ---------------------------------------------------------------- workspace
type PublishState = { phase: 'idle' } | { phase: 'committing' } | { phase: 'done' } | { phase: 'error'; message: string };

function Workspace({ onLogout }: { onLogout: () => void }) {
  const [ws, setWs] = useState<WorkspaceData | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [restored, setRestored] = useState(false);
  const [pub, setPub] = useState<PublishState>({ phase: 'idle' });
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const remote = await loadWorkspace();
        const local = draft.load();
        const ws = local && changeCount(local) > 0 ? local : remote;
        if (ws === local) setRestored(true);
        setWs(ws); setActiveId(ws.items[0]?.id ?? null);
      } catch (e) { setError((e as Error).message); }
    })();
  }, []);

  useEffect(() => { if (ws) { changeCount(ws) ? draft.save(ws) : draft.clear(); } }, [ws]);

  const active = ws?.items.find((i) => i.id === activeId) ?? null;

  const update = (id: string, fn: (i: Item) => Item) => setWs((w) => w && ({ ...w, items: w.items.map((i) => (i.id === id ? fn(i) : i)) }));
  const upload = useCallback((file: File) => uploadFile(file), []);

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
    draft.clear(); const remote = await loadWorkspace(); setWs(remote); setActiveId(remote.items[0]?.id ?? null); setRestored(false);
  };
  const doPublish = async () => {
    const errs = validate(ws); setErrors(errs); if (errs.length) return;
    setPub({ phase: 'committing' });
    try {
      const next = await publish(ws);
      setWs(next); draft.clear(); setRestored(false);
      setPub({ phase: 'done' });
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
            <button className="btn primary" disabled={count === 0 || pub.phase === 'committing'} onClick={doPublish}>{pub.phase === 'committing' ? 'Menyimpan…' : 'Publish'}</button>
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
      <PublishToast state={pub} onClose={() => setPub({ phase: 'idle' })} />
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

// the site's Projects filter shows these, in this order
const CATEGORIES = ['Design', 'Development', 'Shopify'];

// several can be picked; stored as "Design, Development" (always in the order above)
function CategoryPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const parts = value.split(',').map((c) => c.trim()).filter(Boolean);
  const has = (c: string) => parts.some((x) => x.toLowerCase() === c.toLowerCase());
  const legacy = parts.filter((x) => !CATEGORIES.some((c) => c.toLowerCase() === x.toLowerCase()));
  const toggle = (c: string) => onChange(CATEGORIES.filter((x) => (x === c ? !has(x) : has(x))).join(', '));
  return (
    <div className="cat-picker" role="group" aria-label="Kategori">
      {CATEGORIES.map((c) => {
        const on = has(c);
        return <button key={c} type="button" aria-pressed={on} className={'cat-opt' + (on ? ' on' : '')} onClick={() => toggle(c)}>{c}</button>;
      })}
      {legacy.length > 0 && <span className="cat-legacy" title="Kategori lama, pilih yang baru di kiri">{legacy.join(', ')}</span>}
    </div>
  );
}

const FIELDS: { key: keyof Project; label: string; icon: string; placeholder: string; multiline?: boolean }[] = [
  { key: 'category', label: 'Kategori', icon: '🏷️', placeholder: '' },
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
  const setExtra = (i: number, x: ExtraProp) => set('extra', p.extra.map((y, k) => (k === i ? x : y)));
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
              {f.key === 'category'
                ? <CategoryPicker value={String(p.category ?? '')} onChange={(v) => set('category', v)} />
                : f.multiline
                ? <AutoTextarea className="prop-input" value={String(p[f.key])} placeholder={f.placeholder} onChange={(v) => set(f.key, v as never)} />
                : <input className="prop-input" value={String(p[f.key])} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value as never)} />}
            </div>
          ))}
          {p.extra.map((x, i) => (
            <div className="prop prop-extra" key={i}>
              <div className="prop-label"><span>{isUrl(x.value) ? '🔗' : '▫️'}</span>
                <input className="prop-name" value={x.label} placeholder="Nama properti" autoFocus={!x.label && !x.value}
                  onChange={(e) => setExtra(i, { ...x, label: e.target.value })} />
              </div>
              <input className="prop-input" value={x.value} placeholder="Isi, atau tempel link (mis. https://figma.com/…)"
                onChange={(e) => setExtra(i, { ...x, value: e.target.value })} />
              {isUrl(x.value) && <a className="prop-open" href={toHref(x.value)} target="_blank" rel="noreferrer" title="Buka link">↗</a>}
              <button className="prop-remove" type="button" title="Hapus properti" onClick={() => set('extra', p.extra.filter((_, k) => k !== i))}>×</button>
            </div>
          ))}
          <button className="prop-add" type="button" onClick={() => set('extra', [...p.extra, { label: '', value: '' }])}>＋ Tambah properti</button>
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
// same rule the site uses to show a property value as a link
const isUrl = (v: string) => /^(https?:\/\/)?(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([\/?#]\S*)?$/i.test(v.trim());
const toHref = (v: string) => (/^https?:/i.test(v.trim()) ? v.trim() : `https://${v.trim()}`);

function TitleInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <AutoTextarea className="title-input" value={value} placeholder="Untitled" onChange={(v) => onChange(v.replace(/\n/g, ' '))} />;
}

function AutoTextarea({ value, onChange, className, placeholder }: { value: string; onChange: (v: string) => void; className: string; placeholder?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }, [value]);
  return <textarea ref={ref} rows={1} className={className} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

function PublishToast({ state, onClose }: { state: PublishState; onClose: () => void }) {
  if (state.phase === 'idle' || state.phase === 'committing') return null;
  return (
    <div className={`toast ${state.phase}`}>
      {state.phase === 'done' && <><span>✅</span><div><b>Berhasil dipublish!</b> Perubahan langsung live di website. <a href={SITE_URL} target="_blank" rel="noreferrer">Buka website ↗</a></div></>}
      {state.phase === 'error' && <><span>⚠️</span><div><b>Publish gagal.</b> {state.message}</div></>}
      <button className="icon-btn" onClick={onClose}>✕</button>
    </div>
  );
}
