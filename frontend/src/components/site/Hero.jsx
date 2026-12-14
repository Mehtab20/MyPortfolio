import { photoOf, useContent } from '../../data/site';
import { RESUME_PDF, useSectionNav } from './nav';
import { Icon } from './Icons';

// The hero statement; the tagline under it stays editable in the admin (Profile → Tagline).
const HEADLINE = 'I turn complex ideas into working software products.';

export default function Hero() {
  const { profile, work, education } = useContent();
  const goTo = useSectionNav();
  // Go to the contact form with the right inquiry path already picked.
  const ask = (type) => (e) => {
    goTo(e, 'contact');
    window.dispatchEvent(new CustomEvent('portfolio:inquiry', { detail: type }));
  };
  const [first, ...rest] = profile.name.split(' ');
  // Facts are counted from the content itself, so they can never drift from the truth.
  const facts = [
    { v: work.length, l: work.length === 1 ? 'Project' : 'Projects' },
    { v: work.filter((p) => p.caseStudy).length, l: 'Case studies' },
    education[0] && { v: education[0].when.split(/[–-]/).pop().trim(), l: education[0].degree },
  ].filter(Boolean);
  return (
    <section id="hero" className="s-hero" aria-labelledby="hero-title" data-field="1">
      <div className="s-container s-hero__grid">
        <div className="s-hero__copy">
          <p className="s-badge-code s-enter" style={{ '--d': '0.05s' }} title={profile.positioning.join(' | ')}>
            <span className="s-badge-code__spark" aria-hidden="true"><Icon name="sparkles" /></span>
            <span className="s-badge-code__dot" aria-hidden="true" />
            <span className="s-badge-code__tag" aria-hidden="true">&lt;/&gt;</span>
            <span className="s-badge-code__roles">
              {profile.positioning.map((r, i) => (
                <span key={r} className="s-badge-code__role">{i > 0 && <span aria-hidden="true" className="s-badge-code__sep">|</span>}{r}</span>
              ))}
            </span>
          </p>
          <h1 id="hero-title" className="s-display s-hero__name s-enter" style={{ '--d': '0.15s' }}>
            {first} <em>{rest.join(' ')}</em>
          </h1>
          <p className="s-hero__lead s-enter" style={{ '--d': '0.2s' }}>{HEADLINE}</p>
          <p className="s-hero__tag s-enter" style={{ '--d': '0.25s' }}>
            {profile.tagline}
            <span className="s-caret" aria-hidden="true" />
          </p>
          <div className="s-hero__ctas s-enter" style={{ '--d': '0.35s' }}>
            <a href="/?inquiry=employment#contact" className="s-btn" onClick={ask('employment')}>
              <Icon name="chat" /> Hire me <span className="s-btn__arrow" aria-hidden="true">→</span>
            </a>
            <a href="/?inquiry=freelance#contact" className="s-btn s-btn--outline" onClick={ask('freelance')}>
              Start a project
            </a>
            <a href="/#work" className="s-btn s-btn--outline" onClick={(e) => goTo(e, 'work')}>
              <span className="s-only-wide"><Icon name="grid" /></span><span className="s-only-phone"><Icon name="external" /></span> View projects
            </a>
            <a href={RESUME_PDF} download="Mehtab-Akbar-Resume.pdf" className="s-btn s-btn--outline s-btn--cv">
              <Icon name="download" /> <span className="s-btn--cv__long">Download CV</span><span className="s-btn--cv__short">Résumé</span> <span className="s-sr">(PDF)</span>
            </a>
          </div>
          <div className="s-socials s-enter" style={{ '--d': '0.45s' }}>
            <a className="s-round" href={profile.github} target="_blank" rel="noreferrer" aria-label="GitHub (opens in a new tab)"><Icon name="github" /></a>
            <a className="s-round" href={profile.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn (opens in a new tab)"><Icon name="linkedin" /></a>
            <a className="s-round" href={`mailto:${profile.email}`} aria-label="Email"><Icon name="mail" /></a>
          </div>
        </div>
        <div className="s-photo s-enter" style={{ '--d': '0.1s' }}>
          <img src={photoOf(profile)} alt={`Portrait of ${profile.name}`} width="320" height="320" fetchPriority="high" />
        </div>
      </div>
      <div className="s-container s-hero__foot">
        <a href="/#about" className="s-scroll" onClick={(e) => goTo(e, 'about')}>
          <span className="s-round" aria-hidden="true"><Icon name="arrowDown" /></span> Scroll to explore
        </a>
        <span className="s-hero__rule" aria-hidden="true" />
        <dl className="s-facts">
          {facts.map((f) => (
            <div key={f.l}><dt>{f.l}</dt><dd>{f.v}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  );
}
