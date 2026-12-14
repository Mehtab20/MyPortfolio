import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../../data/site';
import SectionHead from './SectionHead';

export function StatusBadge({ status }) {
  return <span className={`s-status s-status--${status.tone}`}>{status.label}</span>;
}

/** The project's cover screenshot (a real capture in public/work/<project>/), else its architecture flow. */
function Thumb({ p }) {
  const c = p.cover;
  if (c?.src) {
    const desk = c.frame === 'desktop';
    return (
      <div className={`s-thumb s-thumb--shot${desk ? ' s-thumb--desk' : ''}`}>
        <img src={c.src} alt={c.alt || `${p.title} screen`} width={desk ? 1280 : 390} height={desk ? 800 : 844} loading="lazy" decoding="async" />
      </div>
    );
  }
  const cols = p.diagram?.columns || [];
  if (!cols.length) return <div className="s-thumb s-thumb--soon"><span>Case study coming soon</span></div>;
  return (
    <div className="s-thumb s-thumb--flow" aria-hidden="true">
      <span className="s-thumb__cap">{p.diagram.caption}</span>
      <ol>
        {cols.map((c) => <li key={c.label}>{c.label}</li>)}
      </ol>
    </div>
  );
}

/** One project card. `preview` renders it for the admin: no links out and no reveal animation. */
export function ProjectCard({ p, i = 0, preview = false }) {
  const hid = `p-${p.slug || 'preview'}`;
  return (
    <article className="s-card s-project" data-reveal={preview ? undefined : ''} style={{ '--d': `${0.05 * i}s` }} aria-labelledby={hid}>
      <Thumb p={p} />
      <div className="s-project__top">
        <h3 id={hid}>{p.title || 'Untitled project'}</h3>
        {p.status && <StatusBadge status={p.status} />}
      </div>
      {p.year && <p className="s-project__year">{p.year}</p>}
      <p className="s-body">{p.summary}</p>
      {p.stack?.length > 0 && (
        <ul className="s-chips" aria-label="Technologies">
          {p.stack.slice(0, 4).map((t) => <li key={t} className="s-chip">{t}</li>)}
        </ul>
      )}
      {p.caseStudy ? (
        preview ? <span className="s-project__go">Read case study →</span> : <Link to={`/work/${p.slug}`} className="s-project__go">Read case study →</Link>
      ) : p.links?.length ? (
        preview ? <span className="s-project__go">{p.links[0].label} →</span> : (
          <a href={p.links[0].href} className="s-project__go" target="_blank" rel="noreferrer">
            {p.links[0].label} →<span className="s-sr"> (opens in a new tab)</span>
          </a>
        )
      ) : (
        <span className="s-project__go" style={{ color: 'var(--s-text-3)' }}>Details coming soon</span>
      )}
    </article>
  );
}

export default function Work() {
  const { work } = useContent();
  const [filter, setFilter] = useState('all');
  const list = filter === 'featured' ? work.filter((p) => p.featured) : work;
  return (
    <section id="work" className="s-section" aria-labelledby="work-title" data-field="0.4">
      <div className="s-container">
        <SectionHead id="work-title" eyebrow="Selected work" title={['Featured ', { em: 'projects' }]} subtitle="Real systems, each with a write-up of how it’s built." />
        <div className="s-filter" role="group" aria-label="Filter projects">
          {[['all', 'All'], ['featured', 'Featured']].map(([k, label]) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
          ))}
        </div>
        <div className="s-projects">
          {list.map((p, i) => <ProjectCard key={p.slug} p={p} i={i} />)}
        </div>
        <p className="s-page__next"><Link to="/projects">All projects, filtered by technology →</Link></p>
      </div>
    </section>
  );
}
