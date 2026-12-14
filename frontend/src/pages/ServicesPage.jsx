import { Link } from 'react-router-dom';
import SiteLayout from '../components/site/SiteLayout';
import Services from '../components/site/Services';
import { useReveal, usePageMeta } from '../components/site/hooks';
import { useContent } from '../data/site';

// How a freelance project runs. No prices or delivery promises: those are agreed per project.
const STEPS = [
  { t: 'Talk it through', d: 'You describe the problem, who it’s for and what exists today. I ask questions until the scope is clear.' },
  { t: 'Agree the scope', d: 'A short written plan: features, the data model, what’s in and out, and the milestones.' },
  { t: 'Build in steps', d: 'Each milestone ships to a preview link you can try, so you see progress and can steer early.' },
  { t: 'Launch and hand over', d: 'Deployment, the code in your repository and notes on how it works, so you are never locked in.' },
];

export default function ServicesPage() {
  const { work, profile } = useContent();
  usePageMeta({
    title: `Services — ${profile.name}`,
    description: `What ${profile.name} builds for clients, the projects that show it, and how a project runs.`,
    path: '/services',
  });
  useReveal([]);
  const studies = work.filter((p) => p.caseStudy);
  return (
    <SiteLayout>
      <h1 className="s-sr">Services</h1>
      <Services />
      <section className="s-section" aria-labelledby="process-title">
        <div className="s-container">
          <header className="s-head" data-reveal>
            <p className="s-eyebrow">Process</p>
            <h2 id="process-title" className="s-display">How a project <em>runs</em></h2>
          </header>
          <ol className="s-principles s-steps">
            {STEPS.map((s, i) => (
              <li key={s.t} className="s-card" data-reveal style={{ '--d': `${0.06 * i}s` }}>
                <span className="s-principles__n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </li>
            ))}
          </ol>
          {studies.length > 0 && (
            <p className="s-page__next" data-reveal>
              See the evidence: {studies.map((p, i) => <span key={p.slug}>{i > 0 && (i === studies.length - 1 ? ' and ' : ', ')}<Link to={`/work/${p.slug}`}>{p.title}</Link></span>)}.
            </p>
          )}
          <p className="s-page__next" data-reveal><Link className="s-btn" to="/?inquiry=freelance#contact">Start a project <span className="s-btn__arrow" aria-hidden="true">→</span></Link></p>
        </div>
      </section>
    </SiteLayout>
  );
}
