import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import { blankLike } from './fields';
import HelpLink from './Help';
import SearchBox, { NoMatches } from './Search';
import { STATE, api, matches, sectionOf, titleOf, useAdmin } from './shared';

/** A second line that tells similar items apart. */
function subtitle(collection, d) {
  if (!d) return '';
  if (collection === 'projects') return [d.kind, d.year].filter(Boolean).join(' · ');
  if (collection === 'experience') return [d.org, d.when].filter(Boolean).join(' · ');
  if (collection === 'education') return [d.school, d.when].filter(Boolean).join(' · ');
  if (collection === 'skills') return d.items?.length ? `${d.items.length} items` : '';
  return String(d.body || d.note || '').slice(0, 90);
}

function Thumb({ d }) {
  const src = d?.cover?.src;
  const letter = (titleOf(d, '?')[0] || '?').toUpperCase();
  return <span className="adm-thumb" aria-hidden="true">{src ? <img src={src} alt="" loading="lazy" /> : letter}</span>;
}

export default function Collection({ token }) {
  const { collection } = useParams();
  const section = sectionOf(collection);
  const rows = useQuery(api.content.adminList, section ? { token, collection } : 'skip');
  const move = useMutation(api.content.move);
  const create = useMutation(api.content.create);
  const navigate = useNavigate();
  const { run, toast } = useAdmin();
  const [query, setQuery] = useState('');
  const sorted = useMemo(() => (rows ? [...rows].sort((a, b) => a.position - b.position) : null), [rows]);

  useEffect(() => {
    if (section?.single && sorted?.[0]) navigate(`/admin/${collection}/${sorted[0]._id}`, { replace: true });
  }, [section, sorted, collection, navigate]);

  if (!section) return <p>Unknown section.</p>;
  if (!sorted) return <ListSkeleton />;
  const shown = sorted.filter((r) => matches(query, titleOf(r.draft ?? r.data, ''), JSON.stringify(r.draft ?? r.data)));
  const onSite = sorted.filter((r) => r.state !== 'unpublished');
  const shownOn = shown.filter((r) => r.state !== 'unpublished');
  const shownOff = shown.filter((r) => r.state === 'unpublished');
  const reorder = async (r, dir) => {
    const ok = await run(() => move({ token, id: r._id, dir }).then(() => true));
    if (ok) toast('Order updated on the site.', 'ok', { label: 'Undo', fn: () => run(() => move({ token, id: r._id, dir: -dir }), 'Order put back.') });
  };
  const row = (r, arrows) => {
    const d = r.draft ?? r.data;
    const i = onSite.indexOf(r);
    const [txt, cls] = STATE[r.state];
    const sub = subtitle(collection, d);
    return (
      <li key={r._id} className="adm-card adm-rowitem">
        <Thumb d={d} />
        <span className="adm-rowitem__text">
          <Link to={`/admin/${collection}/${r._id}`} className="adm-rowitem__title">{titleOf(d, 'Untitled')}</Link>
          {sub && <span className="adm-rowitem__sub">{sub}</span>}
        </span>
        <span className={`adm-pill ${cls}`}>{txt}</span>
        {arrows && (
          <span className="adm-rowitem__tools">
            <button type="button" disabled={i <= 0} onClick={() => reorder(r, -1)} aria-label="Move up">↑</button>
            <button type="button" disabled={i === onSite.length - 1} onClick={() => reorder(r, 1)} aria-label="Move down">↓</button>
          </span>
        )}
      </li>
    );
  };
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
      <ol className="adm-rows">{shownOn.map((r) => row(r, !query))}</ol>
      {shownOff.length > 0 && (
        <>
          <h2 className="adm-subhead">Not on the site <span className="adm-count">{shownOff.length}</span></h2>
          <p className="adm-hint" style={{ marginTop: -6, marginBottom: 10 }}>New drafts and hidden items. Open one to publish or delete it.</p>
          <ol className="adm-rows">{shownOff.map((r) => row(r, false))}</ol>
        </>
      )}
      <p className="adm-muted adm-note">Order here is the order on the site. Changes to order are live at once, with Undo.{query && ' Clear the search to reorder.'}</p>
    </>
  );
}

function ListSkeleton() {
  return (
    <div aria-busy="true">
      <p className="adm-sr" role="status">Loading…</p>
      <div className="adm-skel" style={{ width: 200, height: 34, marginBottom: 20 }} />
      <div className="adm-rows">{[0, 1, 2, 3].map((i) => <div key={i} className="adm-card adm-skel" style={{ height: 74 }} />)}</div>
    </div>
  );
}
