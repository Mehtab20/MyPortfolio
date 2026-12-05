import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import { blankLike } from './fields';
import HelpLink from './Help';
import SearchBox, { NoMatches } from './Search';
import { STATE, api, matches, sectionOf, titleOf, useAdmin } from './shared';

export default function Collection({ token }) {
  const { collection } = useParams();
  const section = sectionOf(collection);
  const rows = useQuery(api.content.adminList, section ? { token, collection } : 'skip');
  const move = useMutation(api.content.move);
  const create = useMutation(api.content.create);
  const navigate = useNavigate();
  const { run } = useAdmin();
  const [query, setQuery] = useState('');
  const sorted = useMemo(() => (rows ? [...rows].sort((a, b) => a.position - b.position) : null), [rows]);

  useEffect(() => {
    if (section?.single && sorted?.[0]) navigate(`/admin/${collection}/${sorted[0]._id}`, { replace: true });
  }, [section, sorted, collection, navigate]);

  if (!section) return <p>Unknown section.</p>;
  if (!sorted) return <p className="adm-muted">Loading…</p>;
  const shown = sorted.filter((r) => matches(query, titleOf(r.draft ?? r.data, ''), JSON.stringify(r.draft ?? r.data)));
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
      <header className="adm-head">
        <h1>{section.label}</h1>
        <div className="adm-head__tools"><HelpLink anchor="lists-and-order" topic="lists and order" /><button type="button" className="adm-btn" onClick={addNew}>+ New</button></div>
      </header>
      {sorted.length > 0 && <SearchBox value={query} onChange={setQuery} what={section.label.toLowerCase()} />}
      {sorted.length === 0 && <p className="adm-muted adm-empty">No {section.label.toLowerCase()} yet. Press <strong>+ New</strong> to add the first one; it stays a draft until you publish it.</p>}
      {shown.length === 0 && query && <NoMatches query={query} onClear={() => setQuery('')} />}
      <ol className="adm-rows">
        {shown.map((r) => {
          const i = sorted.indexOf(r);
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
      <p className="adm-muted adm-note">Order here is the order on the site. Changes to order are live immediately.{query && ' Clear the search to see every item.'}</p>
    </>
  );
}
