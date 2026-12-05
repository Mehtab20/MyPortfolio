import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'convex/react';
import HelpLink from './Help';
import SearchBox from './Search';
import { api, matches, recentTitle, sectionOf, when } from './shared';

export default function Overview({ token }) {
  const o = useQuery(api.content.overview, { token });
  const [query, setQuery] = useState('');
  if (!o) return <p className="adm-muted">Loading…</p>;
  const drafts = o.drafts.filter((d) => matches(query, d.title, sectionOf(d.collection)?.label));
  const recent = o.recent.filter((d) => matches(query, recentTitle(d), sectionOf(d.collection)?.label));
  return (
    <>
      <header className="adm-head">
        <h1>Overview</h1>
        <div className="adm-head__tools"><HelpLink anchor="how-it-works" topic="how publishing works" /><a className="adm-btn adm-btn--ghost" href="/" target="_blank" rel="noreferrer">View site<span className="adm-sr"> (opens in new tab)</span> ↗</a></div>
      </header>
      <div className="adm-stats">
        <Link to="/admin/messages" className="adm-card adm-stat"><span>Unread messages</span><strong>{o.unread}</strong></Link>
        <div className="adm-card adm-stat"><span>Unpublished changes</span><strong>{o.drafts.length}</strong></div>
        <Link to="/admin/projects" className="adm-card adm-stat"><span>Projects</span><strong>{o.counts.projects}</strong></Link>
        <Link to="/admin/experience" className="adm-card adm-stat"><span>Timeline entries</span><strong>{o.counts.experience + o.counts.education}</strong></Link>
      </div>
      <SearchBox value={query} onChange={setQuery} what="drafts and recent edits" />
      <div className="adm-cols">
        <section className="adm-card">
          <h2>Waiting to publish</h2>
          {drafts.length === 0 ? <p className="adm-muted">{query ? 'No drafts match.' : 'Nothing. Everything on the site is up to date.'}</p> : (
            <ul className="adm-list">{drafts.map((d) => <li key={d._id}><Link to={`/admin/${d.collection}/${d._id}`}>{d.title}</Link><span className="adm-muted">{sectionOf(d.collection)?.label}</span></li>)}</ul>
          )}
        </section>
        <section className="adm-card">
          <h2>Recently edited</h2>
          {recent.length === 0 && <p className="adm-muted">{query ? 'No recent edits match.' : 'No edits yet. Pick a section on the left to start.'}</p>}
          <ul className="adm-list">{recent.map((d) => <li key={d._id}><Link to={`/admin/${d.collection}/${d._id}`}>{recentTitle(d)}</Link><span className="adm-muted">{when(d.updatedAt)}</span></li>)}</ul>
        </section>
      </div>
    </>
  );
}
