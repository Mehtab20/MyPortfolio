import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import FieldEditor from './FieldEditor';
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

  const serverCopy = useMemo(() => (row ? structuredClone(row.draft ?? row.data) : null), [row]);
  const dirty = edits !== null;
  const local = edits ?? serverCopy;

  const { backup, clearBackup } = useLocalBackup(id, dirty, local, row?.updatedAt || 0);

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
          <FieldEditor value={local} onChange={(v) => { setEdits(v); }} path={id} />
        </div>
        <aside className="adm-editor__side" aria-label="Publishing">
          <div className="adm-card adm-actions">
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
      <div className="adm-mobilebar" role="group" aria-label="Publish actions">
        <button type="button" className="adm-btn" onClick={doPublish} disabled={busy}>{busy ? 'Working…' : 'Publish'}</button>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={save} disabled={!dirty || busy}>Save draft</button>
      </div>
    </>
  );
}
