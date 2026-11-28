import { Link } from 'react-router-dom';
import portrait from '../../assets/portrait.webp';
import { useContent } from '../../data/site';
import { useSectionNav } from './SiteNav';
import { Icon } from './Icons';

export default function Hero() {
  const { profile } = useContent();
  const goTo = useSectionNav();
  const [first, ...rest] = profile.name.split(' ');
  return (
    <section id="hero" className="s-container s-hero" aria-labelledby="hero-title">
      <div className="s-photo s-enter" style={{ '--d': '0.05s' }}>
        <img src={portrait} alt={`Portrait of ${profile.name}`} width="208" height="208" fetchPriority="high" />
      </div>
      <p className="s-badge-code s-enter" style={{ '--d': '0.15s' }}>&lt;{profile.positioning.join(' | ')} /&gt;</p>
      <h1 id="hero-title" className="s-display s-hero__name s-enter" style={{ '--d': '0.25s' }}>
        {first} <em>{rest.join(' ')}</em>
      </h1>
      <p className="s-hero__tag s-enter" style={{ '--d': '0.35s' }}>{profile.tagline}</p>
      <div className="s-hero__ctas s-enter" style={{ '--d': '0.45s' }}>
        <a href="/#contact" className="s-btn" onClick={(e) => goTo(e, 'contact')}>
          Let’s talk <span className="s-btn__arrow" aria-hidden="true">→</span>
        </a>
        <a href="/#work" className="s-btn s-btn--outline" onClick={(e) => goTo(e, 'work')}>View projects</a>
        <Link to={profile.resume} className="s-btn s-btn--text"><Icon name="download" /> Résumé</Link>
      </div>
      <div className="s-socials s-enter" style={{ '--d': '0.55s' }}>
        <a className="s-round" href={profile.github} target="_blank" rel="noreferrer" aria-label="GitHub"><Icon name="github" /></a>
        <a className="s-round" href={profile.linkedin} target="_blank" rel="noreferrer" aria-label="LinkedIn"><Icon name="linkedin" /></a>
        <a className="s-round" href={`mailto:${profile.email}`} aria-label="Email"><Icon name="mail" /></a>
      </div>
    </section>
  );
}
