import { useEffect, useState } from 'react';
import { useMutation, useQuery } from './data';
import HelpLink from './Help';
import SearchBox, { NoMatches } from './Search';
import Confirm from './Dialog';
import { api, matches, useAdmin, when } from './shared';

const FOLDERS = [['inbox', 'Inbox'], ['unread', 'Unread'], ['archived', 'Archived']];
const TYPES = { employment: 'Job', freelance: 'Project', general: 'General' };
const STATUSES = [['new', 'New'], ['reviewing', 'Reviewing'], ['qualified', 'Qualified'], ['contacted', 'Contacted'], ['proposal', 'Proposal'], ['won', 'Won'], ['lost', 'Lost']];
const statusLabel = (k) => STATUSES.find(([v]) => v === k)?.[1] || k;

/** Private notes on one lead, saved on demand. Keyed by message, so switching messages resets it. */
function Notes({ message, save }) {
  const [text, setText] = useState(message.notes || '');
  const changed = text !== (message.notes || '');
  return (
    <div className="adm-field adm-lead__notes">
      <label htmlFor="lead-notes">Private notes</label>
      <textarea id="lead-notes" rows={4} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Only you see these." />
      <div><button type="button" className="adm-btn adm-btn--sm" disabled={!changed} onClick={() => save(text)}>Save notes</button></div>
    </div>
  );
}

export default function Messages() {
  const [folder, setFolder] = useState('inbox');
  const [openId, setOpenId] = useState(null);
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [stage, setStage] = useState('all');
  const archived = folder === 'archived';
  const list = useQuery(api.messages.list, { archived });
  const update = useMutation(api.messages.update);
  const remove = useMutation(api.messages.remove);
  const setStatus = useMutation(api.messages.setStatus);
  const setNotes = useMutation(api.messages.setNotes);
  // The pipeline shows once the database has the lead columns (migration 006).
  const pipeline = Boolean(list?.some((m) => m.status));
  const { run, toast } = useAdmin();
  const open = list?.find((m) => m._id === openId);
  // "Unread" keeps a message you just opened in view until you pick another.
  const shown = (list || []).filter((m) => (folder !== 'unread' || !m.read || m._id === openId) && matches(query, m.name, m.email, m.subject, m.message, m.notes) && (stage === 'all' || m.status === stage));

  useEffect(() => {
    if (open && !open.read) run(() => update({ id: open._id, read: true }));
  }, [open, update, run]);

  const pick = (f) => { setFolder(f); setOpenId(null); };
  const archive = (m) => {
    setOpenId(null);
    run(() => update({ id: m._id, archived: !m.archived }).then(() => true)).then((ok) => {
      if (ok) toast(m.archived ? 'Moved to inbox.' : 'Archived.', 'ok', { label: 'Undo', fn: () => run(() => update({ id: m._id, archived: m.archived }), 'Undone.') });
    });
  };
  const copy = async (email) => {
    try { await navigator.clipboard.writeText(email); toast('Address copied.'); } catch { toast('Couldn’t copy. Select the address and copy it.', 'err'); }
  };

  return (
    <>
      <header className="adm-head">
        <h1>Messages</h1>
        <div className="adm-head__tools">
          <HelpLink anchor="messages" topic="messages" />
          <div className="adm-tabs" role="group" aria-label="Folder">
            {FOLDERS.map(([k, l]) => <button key={k} type="button" aria-pressed={folder === k} onClick={() => pick(k)}>{l}</button>)}
          </div>
        </div>
      </header>
      <SearchBox value={query} onChange={setQuery} what="messages" />
      {pipeline && (
        <div className="adm-field adm-lead__filter">
          <label htmlFor="lead-stage">Stage</label>
          <select id="lead-stage" value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="all">All stages</option>
            {STATUSES.map(([k, l]) => <option key={k} value={k}>{l} ({(list || []).filter((m) => m.status === k).length})</option>)}
          </select>
        </div>
      )}
      <div className={`adm-inbox${open ? ' is-reading' : ''}`}>
        <ul className="adm-card adm-inbox__list" aria-label={`${FOLDERS.find(([k]) => k === folder)[1]} messages`}>
          {!list ? [0, 1, 2].map((i) => <li key={i} className="adm-skel" style={{ height: 58, margin: 6 }} aria-hidden="true" />) : list.length === 0 ? (
            <li className="adm-muted adm-empty">{archived ? 'Nothing archived. Archived messages land here.' : 'No messages yet. Messages from the contact form appear here.'}</li>
          ) : shown.length === 0 ? (
            query ? <li><NoMatches query={query} onClear={() => setQuery('')} /></li> : <li className="adm-muted adm-empty">All read. Nothing new.</li>
          ) : shown.map((m) => (
            <li key={m._id}>
              <button type="button" className={`adm-msgrow${m._id === openId ? ' is-open' : ''}${m.read ? '' : ' is-unread'}`} aria-current={m._id === openId ? 'true' : undefined} onClick={() => setOpenId(m._id)}>
                <strong>{m.name}{m.read ? '' : <span className="adm-sr"> (unread)</span>}</strong><span>{m.subject}</span>
                <small>{m.status && <><span className="adm-pill adm-pill--off">{TYPES[m.type] || 'General'}</span> <span className={`adm-pill adm-pill--${m.status}`}>{statusLabel(m.status)}</span> </>}{when(m.createdAt)}</small>
              </button>
            </li>
          ))}
        </ul>
        <section className="adm-card adm-inbox__view" aria-live="polite">
          {!open ? <p className="adm-muted">Select a message on the left to read it here.</p> : (
            <>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm adm-inbox__back" onClick={() => setOpenId(null)}>← All messages</button>
              <h2>{open.subject}</h2>
              <p className="adm-muted">{open.name} · <span className="adm-email">{open.email}</span> · {when(open.createdAt)}</p>
              <p className="adm-body">{open.message}</p>
              {open.status && (
                <div className="adm-lead">
                  <p className="adm-muted">{TYPES[open.type] || 'General'} inquiry{open.budget ? ` · Budget: ${open.budget}` : ''}{open.timeline ? ` · Timeline: ${open.timeline}` : ''}</p>
                  <div className="adm-field">
                    <label htmlFor="lead-status">Stage</label>
                    <select id="lead-status" value={open.status} onChange={(e) => run(() => setStatus({ id: open._id, status: e.target.value }), `Moved to ${statusLabel(e.target.value)}.`)}>
                      {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  </div>
                  <Notes key={open._id} message={open} save={(notes) => run(() => setNotes({ id: open._id, notes }), 'Notes saved.')} />
                  {open.events?.length > 0 && (
                    <ol className="adm-lead__history" aria-label="Stage history">
                      {open.events.map((e, i) => <li key={i}>{statusLabel(e.status)} · {when(e.at)}</li>)}
                    </ol>
                  )}
                </div>
              )}
              <div className="adm-actions adm-actions--row">
                <a className="adm-btn" href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: ${open.subject}`)}`}>Reply by email</a>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => copy(open.email)}>Copy address</button>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => archive(open)}>{open.archived ? 'Move to inbox' : 'Archive'}</button>
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => run(() => update({ id: open._id, read: !open.read }))}>Mark {open.read ? 'unread' : 'read'}</button>
                <button type="button" className="adm-btn adm-btn--danger" onClick={() => setDeleting(open)}>Delete…</button>
              </div>
            </>
          )}
        </section>
      </div>
      {deleting && (
        <Confirm
          title="Delete this message?"
          onCancel={() => setDeleting(null)}
          actions={[
            ...(deleting.archived ? [] : [{ label: 'Archive instead', onClick: () => { const m = deleting; setDeleting(null); archive(m); } }]),
            { label: 'Delete for good', kind: 'danger', onClick: () => { const m = deleting; setDeleting(null); setOpenId(null); run(() => remove({ id: m._id }), 'Message deleted.'); } },
          ]}
        >The message from {deleting.name} is removed for good. Archiving keeps it out of your inbox instead.</Confirm>
      )}
    </>
  );
}
