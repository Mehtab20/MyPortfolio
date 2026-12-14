import { Link } from 'react-router-dom';
import SiteLayout from '../components/site/SiteLayout';
import About from '../components/site/About';
import Path from '../components/site/Path';
import { useReveal, usePageMeta } from '../components/site/hooks';
import { useContent } from '../data/site';
import { RESUME_PDF, PDF_NAME } from '../components/site/nav';

/* The full story: about, every skill group, experience and education. */
export default function AboutPage() {
  const { toolkit, profile } = useContent();
  usePageMeta({
    title: `About — ${profile.name}`,
    description: `${profile.name}: ${profile.positioning.join(', ')}. Background, skills by area, experience and education.`,
    path: '/about',
  });
  useReveal([]);
  return (
    <SiteLayout>
      <h1 className="s-sr">About {profile.name}</h1>
      <About />
      <section className="s-section" aria-labelledby="skills-title">
        <div className="s-container">
          <header className="s-head" data-reveal>
            <p className="s-eyebrow">Skills</p>
            <h2 id="skills-title" className="s-display">Skills by <em>area</em></h2>
            <p>The projects show where each one is used.</p>
          </header>
          <ul className="s-skillgroups">
            {toolkit.map((g, i) => (
              <li key={g.name} className="s-card" data-reveal style={{ '--d': `${0.05 * i}s` }}>
                <h3>{g.name}{g.learning && <span className="s-field__opt"> (learning)</span>}</h3>
                {g.note && <p className="s-body">{g.note}</p>}
                <ul className="s-chips" aria-label={`${g.name} skills`}>
                  {g.items.map((s) => <li key={s} className="s-chip">{s}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Path />
      <section className="s-container s-page__next" data-reveal>
        <a className="s-btn s-btn--outline" href={RESUME_PDF} download={PDF_NAME}>Download résumé (PDF)</a>{' '}
        <Link className="s-btn" to="/?inquiry=employment#contact">Talk about a role <span className="s-btn__arrow" aria-hidden="true">→</span></Link>
      </section>
    </SiteLayout>
  );
}
