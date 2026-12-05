/*
 * /admin — manage everything on the site in realtime.
 *
 * Content lives in Convex. Edits are saved as drafts; Publish makes them live
 * for every visitor within a second. Publishing runs the same accuracy rules as
 * the build, and every published version is kept for undo.
 */
import { Component, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { ConvexProvider, ConvexReactClient, useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import FieldEditor from './FieldEditor';
import { blankLike } from './fields';
import '../styles/site.css';
import './admin.css';

const api = anyApi;
const URL_ = import.meta.env.VITE_CONVEX_URL;
const TOKEN_KEY = 'mehtab-admin-token';

const SECTIONS = [
  { id: 'profile', label: 'Profile', single: true },
  { id: 'about', label: 'About', single: true },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'education', label: 'Education' },
  { id: 'services', label: 'Services' },
  { id: 'skills', label: 'Skills' },
];
const sectionOf = (id) => SECTIONS.find((s) => s.id === id);
const titleOf = (d, fallback) => d?.title || d?.name || d?.degree || d?.label || fallback;
const recentTitle = (r) => (r.title && r.title !== r.collection ? r.title : sectionOf(r.collection)?.label || r.collection);
const when = (t) => (t ? new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const STATE = { live: ['Live', 'adm-pill--live'], changes: ['Unpublished changes', 'adm-pill--draft'], unpublished: ['Not on site', 'adm-pill--off'] };

function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}
function setStoredToken(t) {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ }
}

/* ── Feedback, errors and session expiry ───────────────── */

const isAuthError = (e) => /UNAUTHORIZED/.test(String(e?.message ?? e));
const Ctx = createContext({ run: async (fn) => fn(), toast: () => {} });
const useAdmin = () => useContext(Ctx);

// Every write goes through run(): success and failure are always reported,
// and an expired session sends you to sign-in instead of failing silently.
function AdminFeedback({ onExpired, children }) {
  const [t, setT] = useState(null);
  const timer = useRef(0);
  const toast = useCallback((text, kind = 'ok') => {
    clearTimeout(timer.current);
    setT({ text, kind });
    timer.current = setTimeout(() => setT(null), kind === 'err' ? 8000 : 4000);
  }, []);
  const run = useCallback(async (fn, ok) => {
    try {
      const r = await fn();
      if (ok) toast(ok);
      return r;
    } catch (e) {
      console.error(e);
      if (isAuthError(e)) onExpired();
      else toast('That didn’t save. Check your connection and try again; your edits are still here.', 'err');
      return undefined;
    }
  }, [toast, onExpired]);
  const value = useMemo(() => ({ run, toast }), [run, toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className={`adm-toast${t ? ' is-on' : ''}${t?.kind === 'err' ? ' is-err' : ''}`} role={t?.kind === 'err' ? 'alert' : 'status'} aria-live="polite">
        {t?.text}
      </div>
    </Ctx.Provider>
  );
}

// A query that fails (expired session, network) shows a way out, not a blank page.
class AdminBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { if (isAuthError(error)) this.props.onExpired(); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="adm-card adm-pad" role="alert">
        <h1>This screen couldn’t load</h1>
        <p className="adm-muted">The server didn’t answer. Your drafts are saved on the server and in this browser.</p>
        <button type="button" className="adm-btn" onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
  }
}

/* ── Login ─────────────────────────────────────────────── */

function Login({ onToken, notice }) {
  const login = useMutation(api.auth.login);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      const r = await login({ password: pw });
      if (r.ok) return onToken(r.token);
      setMsg({
        wrong_password: 'That password isn’t right.',
        locked: 'Too many attempts. Try again in 15 minutes.',
        not_configured: 'Admin isn’t set up yet: add ADMIN_PASSWORD (12+ characters) in the Convex dashboard.',
      }[r.error] || 'Couldn’t sign in.');
    } catch {
      setMsg('Couldn’t reach the server.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="adm-login">
      <form onSubmit={submit} className="adm-card adm-login__card">
        <p className="adm-eyebrow">mehtabakbar.com</p>
        <h1>Admin</h1>
        <div className="adm-field">
          <label htmlFor="adm-pw">Password</label>
          <input id="adm-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        </div>
        {notice && !msg && <p className="adm-msg">{notice}</p>}
        <p className="adm-msg" role="alert">{msg}</p>
        <button className="adm-btn" disabled={busy || !pw}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}

/* ── Overview ──────────────────────────────────────────── */

function Overview({ token }) {
  const o = useQuery(api.content.overview, { token });
  if (!o) return <p className="adm-muted">Loading…</p>;
  return (
    <>
      <header className="adm-head"><h1>Overview</h1><a className="adm-btn adm-btn--ghost" href="/" target="_blank" rel="noreferrer">View site ↗</a></header>
      <div className="adm-stats">
        <Link to="/admin/messages" className="adm-card adm-stat"><span>Unread messages</span><strong>{o.unread}</strong></Link>
        <div className="adm-card adm-stat"><span>Unpublished changes</span><strong>{o.drafts.length}</strong></div>
        <Link to="/admin/projects" className="adm-card adm-stat"><span>Projects</span><strong>{o.counts.projects}</strong></Link>
        <Link to="/admin/experience" className="adm-card adm-stat"><span>Timeline entries</span><strong>{o.counts.experience + o.counts.education}</strong></Link>
      </div>
      <div className="adm-cols">
        <section className="adm-card">
          <h2>Waiting to publish</h2>
          {o.drafts.length === 0 ? <p className="adm-muted">Nothing. Everything on the site is up to date.</p> : (
            <ul className="adm-list">{o.drafts.map((d) => <li key={d._id}><Link to={`/admin/${d.collection}/${d._id}`}>{d.title}</Link><span className="adm-muted">{sectionOf(d.collection)?.label}</span></li>)}</ul>
          )}
        </section>
        <section className="adm-card">
          <h2>Recently edited</h2>
          <ul className="adm-list">{o.recent.map((d) => <li key={d._id}><Link to={`/admin/${d.collection}/${d._id}`}>{recentTitle(d)}</Link><span className="adm-muted">{when(d.updatedAt)}</span></li>)}</ul>
        </section>
      </div>
    </>
  );
}

/* ── Collection list ───────────────────────────────────── */

function Collection({ token }) {
  const { collection } = useParams();
  const section = sectionOf(collection);
  const rows = useQuery(api.content.adminList, section ? { token, collection } : 'skip');
  const move = useMutation(api.content.move);
  const create = useMutation(api.content.create);
  const navigate = useNavigate();
  const { run } = useAdmin();
  const sorted = useMemo(() => (rows ? [...rows].sort((a, b) => a.position - b.position) : null), [rows]);

  useEffect(() => {
    if (section?.single && sorted?.[0]) navigate(`/admin/${collection}/${sorted[0]._id}`, { replace: true });
  }, [section, sorted, collection, navigate]);

  if (!section) return <p>Unknown section.</p>;
  if (!sorted) return <p className="adm-muted">Loading…</p>;
  const addNew = async () => {
    const base = sorted[sorted.length - 1];
    const draft = blankLike(base?.draft ?? base?.data ?? { title: '' });
    if ('title' in draft) draft.title = 'Untitled';
    else if ('name' in draft) draft.name = 'Untitled';
    else if ('degree' in draft) draft.degree = 'Untitled';
    const id = await run(() => create({ token, collection, draft }));
    if (id) navigate(`/admin/${collection}/${id}`);
  };
  return (
    <>
      <header className="adm-head"><h1>{section.label}</h1><button type="button" className="adm-btn" onClick={addNew}>+ New</button></header>
      <ol className="adm-rows">
        {sorted.map((r, i) => {
          const [txt, cls] = STATE[r.state];
          return (
            <li key={r._id} className="adm-card adm-rowitem">
              <Link to={`/admin/${collection}/${r._id}`} className="adm-rowitem__title">{titleOf(r.draft ?? r.data, 'Untitled')}</Link>
              <span className={`adm-pill ${cls}`}>{txt}</span>
              <span className="adm-rowitem__tools">
                <button type="button" disabled={i === 0} onClick={() => run(() => move({ token, id: r._id, dir: -1 }), 'Order updated on the site.')} aria-label="Move up">↑</button>
                <button type="button" disabled={i === sorted.length - 1} onClick={() => run(() => move({ token, id: r._id, dir: 1 }), 'Order updated on the site.')} aria-label="Move down">↓</button>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="adm-muted adm-note">Order here is the order on the site. Changes to order are live immediately.</p>
    </>
  );
}

/* ── Editor ────────────────────────────────────────────── */

function Editor({ token }) {
  const { collection, id } = useParams();
  const section = sectionOf(collection);
  const rows = useQuery(api.content.adminList, { token, collection });
  const row = rows?.find((r) => r._id === id);
  const versions = useQuery(api.content.versions, row ? { token, id } : 'skip');
  const saveDraft = useMutation(api.content.saveDraft);
  const publish = useMutation(api.content.publish);
  const discard = useMutation(api.content.discardDraft);
  const unpublish = useMutation(api.content.unpublish);
  const remove = useMutation(api.content.remove);
  const restore = useMutation(api.content.restore);
  const navigate = useNavigate();
  const { run, toast } = useAdmin();

  // Unsaved edits only; with none, the editor shows the server copy.
  const [edits, setEdits] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const backupKey = `mehtab-admin-backup:${id}`;

  const serverCopy = useMemo(() => (row ? structuredClone(row.draft ?? row.data) : null), [row]);
  const dirty = edits !== null;
  const local = edits ?? serverCopy;

  // Unsaved edits are kept in this browser, so a closed tab or lost session loses nothing.
  const updatedAt = row?.updatedAt || 0;
  const backup = useMemo(() => {
    if (dirty) return null;
    try {
      const b = JSON.parse(localStorage.getItem(backupKey) || 'null');
      return b && b.at > updatedAt && b.at > dismissed ? b : null;
    } catch { return null; }
  }, [backupKey, updatedAt, dirty, dismissed]);
  useEffect(() => {
    if (!dirty || !local) return undefined;
    const h = setTimeout(() => {
      try { localStorage.setItem(backupKey, JSON.stringify({ at: Date.now(), draft: local })); } catch { /* storage full */ }
    }, 400);
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => { clearTimeout(h); window.removeEventListener('beforeunload', warn); };
  }, [dirty, local, backupKey]);
  const clearBackup = () => { try { localStorage.removeItem(backupKey); } catch { /* ignore */ } setDismissed(Date.now()); };

  if (!rows) return <p className="adm-muted">Loading…</p>;
  if (!row || !local) return <p>Not found. <Link to={`/admin/${collection}`}>Back</Link></p>;

  const act = async (fn, ok) => { setBusy(true); try { return await run(fn, ok); } finally { setBusy(false); } };
  const save = async () => {
    const r = await act(() => saveDraft({ token, id, draft: local }).then(() => true), 'Draft saved. Not on the site yet.');
    if (r) { setEdits(null); clearBackup(); }
  };
  const doPublish = async () => {
    const r = await act(async () => {
      if (dirty) await saveDraft({ token, id, draft: local });
      return publish({ token, id });
    });
    if (!r) return;
    setEdits(null);
    clearBackup();
    if (r.ok) toast('Published. Visitors see it now.');
    else toast(`Can’t publish yet: ${r.problems.join('; ')}. Your edits are saved as a draft.`, 'err');
  };
  const leave = (to) => {
    if (dirty && !window.confirm('You have unsaved edits. Leave without saving? (A copy stays in this browser.)')) return;
    navigate(to);
  };
  const live = collection === 'projects' && row.data?.caseStudy ? `/work/${row.data.slug}` : '/';

  return (
    <>
      <header className="adm-head">
        <div>
          <a href={`/admin/${collection}`} className="adm-back" onClick={(e) => { e.preventDefault(); leave(`/admin/${collection}`); }}>← {section?.label}</a>
          <h1>{titleOf(local, section?.label)}</h1>
        </div>
        <span className={`adm-pill ${STATE[dirty ? 'changes' : row.state][1]}`}>{dirty ? 'Unsaved edits' : STATE[row.state][0]}</span>
      </header>
      {backup && (
        <div className="adm-card adm-banner" role="status">
          <span>This browser has unsaved edits from {when(backup.at)}.</span>
          <button type="button" className="adm-btn" onClick={() => { setEdits(backup.draft); }}>Restore them</button>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={clearBackup}>Discard</button>
        </div>
      )}
      <div className="adm-editor">
        <div className="adm-card adm-editor__form">
          <FieldEditor value={local} onChange={(v) => { setEdits(v); }} path={id} />
        </div>
        <aside className="adm-editor__side" aria-label="Publishing">
          <div className="adm-card adm-actions">
            <button type="button" className="adm-btn" onClick={doPublish} disabled={busy}>{busy ? 'Working…' : 'Publish'}</button>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={save} disabled={!dirty || busy}>Save draft</button>
            {(row.draft !== null || dirty) && row.data && (
              <button type="button" className="adm-btn adm-btn--ghost" onClick={async () => { if (await act(() => discard({ token, id }).then(() => true), 'Changes discarded.')) { setEdits(null); clearBackup(); } }}>Discard changes</button>
            )}
            <a className="adm-btn adm-btn--ghost" href={live} target="_blank" rel="noreferrer">View on site ↗</a>
            <p className="adm-muted adm-small">Last published {when(row.publishedAt)}</p>
          </div>
          {!section?.single && (
            <div className="adm-card adm-actions">
              {row.data && <button type="button" className="adm-btn adm-btn--ghost" onClick={() => act(() => unpublish({ token, id }), 'Hidden from the site. It stays here as a draft.')}>Hide from site</button>}
              {confirmDelete ? (
                <button type="button" className="adm-btn adm-btn--danger" onClick={async () => { if (await act(() => remove({ token, id }).then(() => true), 'Deleted.')) { clearBackup(); navigate(`/admin/${collection}`); } }}>Confirm delete</button>
              ) : (
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setConfirmDelete(true)}>Delete…</button>
              )}
            </div>
          )}
          <div className="adm-card">
            <h2>Versions</h2>
            {!versions?.length ? <p className="adm-muted adm-small">Earlier published versions appear here.</p> : (
              <ul className="adm-list">
                {versions.map((v) => (
                  <li key={v._id}>
                    <span>{when(v.at)}</span>
                    <button type="button" className="adm-link" onClick={async () => { if (await act(() => restore({ token, historyId: v._id }).then(() => true), 'Version restored as a draft. Review, then publish.')) setEdits(null); }}>Restore</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}

/* ── Messages ──────────────────────────────────────────── */

function Messages({ token }) {
  const [archived, setArchived] = useState(false);
  const [openId, setOpenId] = useState(null);
  const list = useQuery(api.messages.list, { token, archived });
  const update = useMutation(api.messages.update);
  const remove = useMutation(api.messages.remove);
  const { run } = useAdmin();
  const open = list?.find((m) => m._id === openId);

  useEffect(() => {
    if (open && !open.read) run(() => update({ token, id: open._id, read: true }));
  }, [open, token, update, run]);

  return (
    <>
      <header className="adm-head">
        <h1>Messages</h1>
        <div className="adm-tabs" role="group" aria-label="Folder">
          <button type="button" aria-pressed={!archived} onClick={() => { setArchived(false); setOpenId(null); }}>Inbox</button>
          <button type="button" aria-pressed={archived} onClick={() => { setArchived(true); setOpenId(null); }}>Archived</button>
        </div>
      </header>
      <div className="adm-inbox">
        <ul className="adm-card adm-inbox__list">
          {!list ? <li className="adm-muted">Loading…</li> : list.length === 0 ? <li className="adm-muted">No messages.</li> : list.map((m) => (
            <li key={m._id}>
              <button type="button" className={`adm-msgrow${m._id === openId ? ' is-open' : ''}${m.read ? '' : ' is-unread'}`} onClick={() => setOpenId(m._id)}>
                <strong>{m.name}</strong><span>{m.subject}</span><small>{when(m.createdAt)}</small>
              </button>
            </li>
          ))}
        </ul>
        <section className="adm-card adm-inbox__view" aria-live="polite">
          {!open ? <p className="adm-muted">Select a message.</p> : (
            <>
              <h2>{open.subject}</h2>
              <p className="adm-muted">{open.name} · <a href={`mailto:${open.email}`}>{open.email}</a> · {when(open.createdAt)}</p>
              <p className="adm-body">{open.message}</p>
              <div className="adm-actions adm-actions--row">
                <a className="adm-btn" href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`}>Reply by email</a>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { run(() => update({ token, id: open._id, archived: !open.archived }), open.archived ? 'Moved to inbox.' : 'Archived.'); setOpenId(null); }}>{open.archived ? 'Move to inbox' : 'Archive'}</button>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => run(() => update({ token, id: open._id, read: !open.read }))}>Mark {open.read ? 'unread' : 'read'}</button>
                <button type="button" className="adm-btn adm-btn--danger" onClick={() => { if (window.confirm('Delete this message for good?')) { run(() => remove({ token, id: open._id }), 'Message deleted.'); setOpenId(null); } }}>Delete</button>
              </div>
            </>
          )}
        </section>
      </div>
    </>
  );
}

/* ── Shell ─────────────────────────────────────────────── */

function Shell({ token, onSignOut, onExpired }) {
  const o = useQuery(api.content.overview, { token });
  const [menu, setMenu] = useState(false);
  return (
    <div className="adm-shell">
      <aside className={`adm-side${menu ? ' is-open' : ''}`} aria-label="Admin menu">
        <div className="adm-side__top">
          <Link to="/admin" className="adm-brand">Mehtab <em>Admin</em></Link>
          <button type="button" className="adm-menu-btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu</button>
        </div>
        <nav aria-label="Admin" onClick={() => setMenu(false)}>
          <NavLink end to="/admin">Overview</NavLink>
          {SECTIONS.map((s) => <NavLink key={s.id} to={`/admin/${s.id}`}>{s.label}</NavLink>)}
          <NavLink to="/admin/messages">Messages {o?.unread ? <span className="adm-badge">{o.unread}</span> : null}</NavLink>
        </nav>
        <button type="button" className="adm-link adm-signout" onClick={onSignOut}>Sign out</button>
      </aside>
      <main className="adm-main">
        <AdminBoundary onExpired={onExpired}>
        <Routes>
          <Route index element={<Overview token={token} />} />
          <Route path="messages" element={<Messages token={token} />} />
          <Route path=":collection" element={<Collection token={token} />} />
          <Route path=":collection/:id" element={<Editor token={token} />} />
        </Routes>
        </AdminBoundary>
      </main>
    </div>
  );
}

function Gate() {
  const [token, setToken] = useState(getToken);
  const valid = useQuery(api.auth.check, token ? { token } : 'skip');
  const logout = useMutation(api.auth.logout);
  const [notice, setNotice] = useState('');
  const signIn = (t) => { setStoredToken(t); setToken(t); setNotice(''); };
  const signOut = async () => { try { await logout({ token }); } catch { /* already gone */ } setStoredToken(''); setToken(''); };
  const onExpired = useCallback(() => {
    setStoredToken('');
    setToken('');
    setNotice('Your session ended. Sign in again; unsaved edits are kept in this browser.');
  }, []);

  if (!token || valid === false) return <Login onToken={signIn} notice={notice || (valid === false ? 'Your session ended. Sign in again.' : '')} />;
  if (valid === undefined) return <p className="adm-muted adm-pad">Loading…</p>;
  return <AdminFeedback onExpired={onExpired}><Shell token={token} onSignOut={signOut} onExpired={onExpired} /></AdminFeedback>;
}

export default function AdminApp() {
  const client = useMemo(() => (URL_ ? new ConvexReactClient(URL_) : null), []);
  useEffect(() => {
    document.title = 'Admin — Mehtab Akbar';
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
  return (
    <div className="site adm">
      {client ? (
        <ConvexProvider client={client}><Gate /></ConvexProvider>
      ) : (
        <p className="adm-pad">The admin needs a Convex deployment (VITE_CONVEX_URL). It’s set automatically on production builds.</p>
      )}
    </div>
  );
}
