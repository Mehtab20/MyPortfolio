import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import HelpLink from './Help';
import SearchBox, { NoMatches } from './Search';
import { api, matches, useAdmin, when } from './shared';

export default function Messages({ token }) {
  const [archived, setArchived] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [query, setQuery] = useState('');
  const list = useQuery(api.messages.list, { token, archived });
  const update = useMutation(api.messages.update);
  const remove = useMutation(api.messages.remove);
  const { run } = useAdmin();
  const open = list?.find((m) => m._id === openId);
  const shown = (list || []).filter((m) => matches(query, m.name, m.email, m.subject, m.message));

  useEffect(() => {
    if (open && !open.read) run(() => update({ token, id: open._id, read: true }));
  }, [open, token, update, run]);

  return (
    <>
      <header className="adm-head">
        <h1>Messages</h1>
        <HelpLink anchor="messages" topic="messages" />
        <div className="adm-tabs" role="group" aria-label="Folder">
          <button type="button" aria-pressed={!archived} onClick={() => { setArchived(false); setOpenId(null); }}>Inbox</button>
          <button type="button" aria-pressed={archived} onClick={() => { setArchived(true); setOpenId(null); }}>Archived</button>
        </div>
      </header>
      <SearchBox value={query} onChange={setQuery} what="messages" />
      <div className="adm-inbox">
        <ul className="adm-card adm-inbox__list">
          {!list ? <li className="adm-muted">Loading…</li> : list.length === 0 ? (
            <li className="adm-muted adm-empty">{archived ? 'Nothing archived. Archived messages land here.' : 'No messages yet. Messages from the contact form appear here within a second.'}</li>
          ) : shown.length === 0 ? <li><NoMatches query={query} onClear={() => setQuery('')} /></li> : shown.map((m) => (
            <li key={m._id}>
              <button type="button" className={`adm-msgrow${m._id === openId ? ' is-open' : ''}${m.read ? '' : ' is-unread'}`} onClick={() => setOpenId(m._id)}>
                <strong>{m.name}</strong><span>{m.subject}</span><small>{when(m.createdAt)}</small>
              </button>
            </li>
          ))}
        </ul>
        <section className="adm-card adm-inbox__view" aria-live="polite">
          {!open ? <p className="adm-muted">Select a message on the left to read it here.</p> : (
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
