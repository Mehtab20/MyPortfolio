import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import FieldEditor from './FieldEditor';
import { ProjectPreview, ProjectTabs } from './ProjectParts';
import { problems, tabOfProblem } from './checks';
import HelpLink from './Help';
import Versions from './Versions';
import { useLocalBackup } from './useLocalBackup';
import { STATE, api, sectionOf, titleOf, useAdmin, when } from './shared';

export default function Editor({ token }) {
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tab, setTab] = useState('card');
  const [tried, setTried] = useState(false);
  const [leaveTo, setLeaveTo] = useState(null);

  const serverCopy = useMemo(() => (row ? structuredClone(row.draft ?? row.data) : null), [row]);
  const dirty = edits !== null;
  const local = edits ?? serverCopy;

  const { backup, clearBackup } = useLocalBackup(id, dirty, local, row?.updatedAt || 0);
  const issues = useMemo(() => problems(local, collection), [local, collection]);

  // With unsaved edits, any link inside the admin asks first (sidebar included), and closing the tab warns.
  useEffect(() => {
    if (!dirty) return undefined;
    const onClick = (e) => {
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.origin !== window.location.origin || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      if (a.pathname === window.location.pathname) return;
      e.preventDefault();
      setLeaveTo(a.pathname + a.search);
    };
    const onUnload = (e) => { e.preventDefault(); };
    document.addEventListener('click', onClick, true);
    window.addEventListener('beforeunload', onUnload);
    return () => { document.removeEventListener('click', onClick, true); window.removeEventListener('beforeunload', onUnload); };
  }, [dirty]);

  const act = async (fn, ok) => { setBusy(true); try { return await run(fn, ok); } finally { setBusy(false); } };
  const save = async () => {
    if (!dirty) return toast('Nothing to save: no unsaved edits.');
    const r = await act(() => saveDraft({ token, id, draft: local }).then(() => true), 'Draft saved. Not on the site yet.');
    if (r) { setEdits(null); clearBackup(); }
  };

  // Ctrl/Cmd+S from anywhere on the page (the shell turns it into adm:save).
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; });
  useEffect(() => {
    const onSave = () => saveRef.current();
    window.addEventListener('adm:save', onSave);
    return () => window.removeEventListener('adm:save', onSave);
  }, []);

  if (!rows) return <p className="adm-muted">Loading…</p>;
  if (!row || !local) return <p>Not found. <Link to={`/admin/${collection}`}>Back</Link></p>;

  const doPublish = async () => {
    setTried(true);
    if (issues.length) {
      toast(`Fix ${issues.length === 1 ? 'one thing' : `${issues.length} things`} before publishing: ${issues[0]}`, 'err');
      if (collection === 'projects') setTab(tabOfProblem(issues[0]));
      return;
    }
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
  const live = collection === 'projects' && row.data?.caseStudy ? `/work/${row.data.slug}` : '/';

  return (
    <>
      <header className="adm-head">
        <div>
          <Link to={`/admin/${collection}`} className="adm-back">← {section?.label}</Link>
          <h1>{titleOf(local, section?.label)}</h1>
        </div>
        <div className="adm-head__tools"><HelpLink anchor="how-it-works" topic="drafts, publishing and versions" />
        <span className={`adm-pill ${STATE[dirty ? 'changes' : row.state][1]}`}>{dirty ? 'Unsaved edits' : STATE[row.state][0]}</span></div>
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
          {collection === 'projects'
            ? <ProjectTabs value={local} onChange={setEdits} path={id} tab={tab} setTab={setTab} problemsByTab={tried ? issues.reduce((m, p) => ({ ...m, [tabOfProblem(p)]: (m[tabOfProblem(p)] || 0) + 1 }), {}) : null} />
            : <FieldEditor value={local} onChange={(v) => { setEdits(v); }} path={id} />}
        </div>
        <aside className={`adm-editor__side${collection === 'projects' ? ' adm-editor__side--tall' : ''}`} aria-label="Publishing">
          {collection === 'projects' && <ProjectPreview value={local} />}
          <div className="adm-card adm-actions">
            {issues.length > 0 && (
              <div className="adm-issues" role={tried ? 'alert' : undefined}>
                <b>Before publishing, fix:</b>
                <ul>{issues.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
            )}
            <button type="button" className="adm-btn" onClick={doPublish} disabled={busy}>{busy ? 'Working…' : 'Publish'}</button>
            <button type="button" className="adm-btn adm-btn--ghost" onClick={save} disabled={!dirty || busy} title="Save draft (Ctrl/⌘ + S)">Save draft</button>
            {(row.draft !== null || dirty) && row.data && (
              <button type="button" className="adm-btn adm-btn--ghost" onClick={async () => { if (await act(() => discard({ token, id }).then(() => true), 'Changes discarded.')) { setEdits(null); clearBackup(); } }}>Discard changes</button>
            )}
            <a className="adm-btn adm-btn--ghost" href={live} target="_blank" rel="noreferrer">View on site ↗</a>
            <p className="adm-muted adm-small">Last published {when(row.publishedAt)}</p>
            {collection === 'projects' && local.caseStudy && (
              <p className="adm-muted adm-small">Publishing makes /work/{local.slug} live at once. Its pre-rendered copy for search engines is added on the next approved deploy.</p>
            )}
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
          <Versions versions={versions} onRestore={async (v) => { if (await act(() => restore({ token, historyId: v._id }).then(() => true), 'Version restored as a draft. Review, then publish.')) setEdits(null); }} />
        </aside>
      </div>
      {leaveTo && (
        <LeaveDialog
          onStay={() => setLeaveTo(null)}
          onDiscard={() => { const to = leaveTo; setEdits(null); clearBackup(); setLeaveTo(null); navigate(to); }}
          onSave={async () => { const to = leaveTo; setLeaveTo(null); const r = await act(() => saveDraft({ token, id, draft: local }).then(() => true), 'Draft saved. Not on the site yet.'); if (r) { setEdits(null); clearBackup(); navigate(to); } }}
        />
      )}
      <div className="adm-mobilebar" role="group" aria-label="Publish actions">
        <button type="button" className="adm-btn" onClick={doPublish} disabled={busy}>{busy ? 'Working…' : 'Publish'}</button>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={save} disabled={!dirty || busy}>Save draft</button>
      </div>
    </>
  );
}

/** Asked when leaving with unsaved edits. Esc or the backdrop keeps editing. */
function LeaveDialog({ onStay, onDiscard, onSave }) {
  const first = useRef(null);
  useEffect(() => {
    const back = document.activeElement;
    first.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onStay(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); back?.focus?.(); };
  }, [onStay]);
  return (
    <div className="adm-sheet-scrim" onClick={(e) => { if (e.target === e.currentTarget) onStay(); }}>
      <div className="adm-card adm-sheet" role="dialog" aria-modal="true" aria-labelledby="adm-leave-t">
        <h2 id="adm-leave-t">Leave without saving?</h2>
        <p className="adm-muted" style={{ margin: 0 }}>You have edits that aren’t saved yet. Save them as a draft (not on the site), or throw them away.</p>
        <div className="adm-actions--row" style={{ marginTop: 0, gap: 8 }}>
          <button ref={first} type="button" className="adm-btn adm-btn--ghost" onClick={onStay}>Keep editing</button>
          <button type="button" className="adm-btn adm-btn--danger" onClick={onDiscard}>Discard edits</button>
          <button type="button" className="adm-btn" onClick={onSave}>Save draft &amp; leave</button>
        </div>
      </div>
    </div>
  );
}
