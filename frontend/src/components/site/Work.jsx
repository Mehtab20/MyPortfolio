import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../../data/site';
import SectionHead from './SectionHead';

export function StatusBadge({ status }) {
  return <span className={`s-status s-status--${status.tone}`}>{status.label}</span>;
}

export default function Work() {
  const { work } = useContent();
  const [filter, setFilter] = useState('all');
  const list = filter === 'featured' ? work.filter((p) => p.featured) : work;
  return (
    <section id="work" className="s-section" aria-labelledby="work-title">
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
              <div className="s-project__top">
                <h3 id={`p-${p.slug}`}>{p.title}</h3>
                <span className="s-project__status">{p.status.label}</span>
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
