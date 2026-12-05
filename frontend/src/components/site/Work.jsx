import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../../data/site';
import SectionHead from './SectionHead';

export function StatusBadge({ status }) {
  return <span className={`s-status s-status--${status.tone}`}>{status.label}</span>;
}

// Real prototype captures only (public/work/<project>/). Projects without one show their architecture flow.
const SHOTS = { 'mehzu-ai': '/work/mehzu/today-m.webp' };

/** A real screenshot when the project has one, else its architecture flow from the case study. */
function Thumb({ p }) {
  const shot = SHOTS[p.slug];
  if (shot) {
    return (
      <div className="s-thumb s-thumb--shot">
        <img src={shot} alt={`${p.title} prototype screen`} width="390" height="844" loading="lazy" decoding="async" />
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
          {list.map((p, i) => (
            <article key={p.slug} className="s-card s-project" data-reveal style={{ '--d': `${0.05 * i}s` }} aria-labelledby={`p-${p.slug}`}>
              <Thumb p={p} />
              <div className="s-project__top">
                <h3 id={`p-${p.slug}`}>{p.title}</h3>
                <StatusBadge status={p.status} />
              </div>
              {p.year && <p className="s-project__year">{p.year}</p>}
              <p className="s-body">{p.summary}</p>
              {p.stack.length > 0 && (
                <ul className="s-chips" aria-label="Technologies">
                  {p.stack.slice(0, 4).map((t) => <li key={t} className="s-chip">{t}</li>)}
                </ul>
              )}
              {p.caseStudy ? (
                <Link to={`/work/${p.slug}`} className="s-project__go">Read case study →</Link>
              ) : (
                <span className="s-project__go" style={{ color: 'var(--s-text-3)' }}>Details coming soon</span>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
