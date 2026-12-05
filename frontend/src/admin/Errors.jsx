import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import HelpLink from './Help';
import SearchBox, { NoMatches } from './Search';
import { api, matches, useAdmin, when } from './shared';

/** Errors visitors' browsers hit on the public site (newest 100). */
export default function Errors({ token }) {
  const list = useQuery(api.errors.list, { token });
  const clear = useMutation(api.errors.clear);
  const { run } = useAdmin();
  const [query, setQuery] = useState('');
  const shown = (list || []).filter((e) => matches(query, e.message, e.where));
  return (
    <>
      <header className="adm-head">
        <h1>Site errors</h1>
        <div className="adm-head__tools">
          <HelpLink anchor="site-errors" topic="site errors" />
          {list?.length > 0 && (
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { if (window.confirm('Clear every recorded error?')) run(() => clear({ token }), 'Errors cleared.'); }}>Clear all</button>
          )}
        </div>
      </header>
      {!list ? <p className="adm-muted">Loading…</p> : list.length === 0 ? (
        <p className="adm-muted adm-empty">No errors recorded. When a visitor’s browser hits a script error on the site, it appears here within a second.</p>
      ) : (
        <>
          <SearchBox value={query} onChange={setQuery} what="errors" />
          {shown.length === 0 && <NoMatches query={query} onClear={() => setQuery('')} />}
          <ul className="adm-rows">
            {shown.map((e) => (
              <li key={e._id} className="adm-card adm-errrow">
                <strong>{e.message}</strong>
                <span className="adm-muted adm-small">{e.where} · {when(e.at)}</span>
                {e.stack && <details><summary>Stack trace</summary><pre>{e.stack}</pre></details>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
