import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from 'convex/react';
import HelpLink from './Help';
import SearchBox from './Search';
import Confirm from './Dialog';
import { Icon } from '../components/site/Icons';
import { SITE_URL } from '../site';
import { api, matches, recentTitle, sectionOf, useAdmin, when } from './shared';

const WEEK = 7 * 24 * 60 * 60 * 1000;

export default function Overview({ token }) {
  const o = useQuery(api.content.overview, { token });
  const errors = useQuery(api.errors.list, { token });
  const publish = useMutation(api.content.publish);
  const remove = useMutation(api.content.remove);
  const { run, toast } = useAdmin();
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState(null);
  // Read once per render from the query result, not the clock, so the count is stable.
  const [since] = useState(() => Date.now() - WEEK);

  if (!o) return <OverviewSkeleton />;
  const drafts = o.drafts.filter((d) => matches(query, d.title, sectionOf(d.collection)?.label));
  const hidden = (o.hidden || []).filter((d) => matches(query, d.title, sectionOf(d.collection)?.label));
  const recent = o.recent.filter((d) => matches(query, recentTitle(d), sectionOf(d.collection)?.label));
  const recentErrors = errors ? errors.filter((e) => e.at >= since).length : null;
  const live = o.live || o.counts;
  const showAgain = async (d) => {
    const r = await run(() => publish({ token, id: d._id }));
    if (!r) return;
    if (r.ok) toast(`${d.title} is on the site again.`);
    else toast(`Can’t show it yet: ${r.problems.join('; ')}. Open it to fix.`, 'err');
  };

  return (
    <>
      <header className="adm-head">
        <div>
          <h1>Overview</h1>
          <p className="adm-muted adm-status"><span className="adm-dot" aria-hidden="true" />Site live at {SITE_URL.replace(/^https:\/\//, '')}</p>
        </div>
        <div className="adm-head__tools"><HelpLink anchor="how-it-works" topic="how publishing works" /><a className="adm-btn adm-btn--ghost" href="/" target="_blank" rel="noreferrer">View site<span className="adm-sr"> (opens in new tab)</span> ↗</a></div>
      </header>
      <div className="adm-stats">
        <Link to="/admin/projects" className="adm-card adm-stat"><span>Projects on the site</span><strong>{live.projects}</strong><small>{o.counts.projects - live.projects ? `${o.counts.projects - live.projects} not on the site` : 'All shown'}</small></Link>
        <a href="#adm-waiting" className="adm-card adm-stat"><span>Unpublished changes</span><strong>{o.drafts.length}</strong><small>{o.drafts.length ? 'Saved, not live yet' : 'Everything is live'}</small></a>
        <Link to="/admin/messages" className="adm-card adm-stat"><span>Unread messages</span><strong>{o.unread}</strong><small>From the contact form</small></Link>
        <Link to="/admin/errors" className="adm-card adm-stat"><span>Site errors, 7 days</span><strong>{recentErrors ?? '…'}</strong><small>From visitors’ browsers</small></Link>
      </div>
      <SearchBox value={query} onChange={setQuery} what="drafts and recent edits" />
      <div className="adm-cols">
        <section className="adm-card" id="adm-waiting" aria-labelledby="adm-waiting-t">
          <h2 id="adm-waiting-t">Waiting to publish</h2>
          {drafts.length === 0 ? <p className="adm-muted">{query ? 'No drafts match.' : 'Nothing. Everything on the site is up to date.'}</p> : (
            <ul className="adm-list">{drafts.map((d) => <li key={d._id}><Link to={`/admin/${d.collection}/${d._id}`}>{d.title}</Link><span className="adm-muted">{sectionOf(d.collection)?.label} · {when(d.updatedAt)}</span></li>)}</ul>
          )}
        </section>
        <section className="adm-card" aria-labelledby="adm-hidden-t">
          <h2 id="adm-hidden-t">Not on the site</h2>
          <p className="adm-hint" style={{ marginTop: -6 }}>New drafts and hidden items. Kept here until you show or delete them.</p>
          {hidden.length === 0 ? <p className="adm-muted">{query ? 'Nothing matches.' : 'None.'}</p> : (
            <ul className="adm-list">{hidden.map((d) => (
              <li key={d._id} className="adm-list__act">
                <span><Link to={`/admin/${d.collection}/${d._id}`}>{d.title}</Link><span className="adm-muted"> · {sectionOf(d.collection)?.label}</span></span>
                <span className="adm-list__btns">
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => showAgain(d)}>Show on site</button>
                  <button type="button" className="adm-btn adm-btn--danger adm-btn--sm" onClick={() => setDeleting(d)} aria-label={`Delete ${d.title}`}>Delete…</button>
                </span>
              </li>
            ))}</ul>
          )}
        </section>
        <section className="adm-card">
          <h2>Recently edited</h2>
          {recent.length === 0 && <p className="adm-muted">{query ? 'No recent edits match.' : 'No edits yet. Pick a section on the left to start.'}</p>}
          <ul className="adm-list">{recent.map((d) => <li key={d._id}><Link to={`/admin/${d.collection}/${d._id}`}>{recentTitle(d)}</Link><span className="adm-muted">{when(d.updatedAt)}</span></li>)}</ul>
        </section>
        <section className="adm-card">
          <h2>Quick actions</h2>
          <div className="adm-quick">
            <Link to="/admin/projects" className="adm-btn adm-btn--ghost"><Icon name="folder" size={18} />Projects</Link>
            <Link to="/admin/profile" className="adm-btn adm-btn--ghost"><Icon name="user" size={18} />Edit profile</Link>
            <Link to="/admin/experience" className="adm-btn adm-btn--ghost"><Icon name="briefcase" size={18} />Experience</Link>
            <Link to="/admin/messages" className="adm-btn adm-btn--ghost"><Icon name="mail" size={18} />Messages</Link>
          </div>
        </section>
      </div>
      {deleting && (
        <Confirm
          title={`Delete “${deleting.title}”?`}
          onCancel={() => setDeleting(null)}
          actions={[{ label: 'Delete for good', kind: 'danger', onClick: async () => { const d = deleting; setDeleting(null); await run(() => remove({ token, id: d._id }), `${d.title} deleted.`); } }]}
        >It disappears from the admin as well as the site, and this can’t be undone. To keep it out of sight but recoverable, leave it here.</Confirm>
      )}
    </>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-busy="true">
      <p className="adm-sr" role="status">Loading the overview…</p>
      <div className="adm-skel" style={{ width: 220, height: 34, marginBottom: 20 }} />
      <div className="adm-stats">{[0, 1, 2, 3].map((i) => <div key={i} className="adm-card adm-skel" style={{ height: 112 }} />)}</div>
      <div className="adm-cols">{[0, 1].map((i) => <div key={i} className="adm-card adm-skel" style={{ height: 220 }} />)}</div>
    </div>
  );
}
