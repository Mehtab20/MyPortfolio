import { Link } from 'react-router-dom';
import { useContent } from '../../data/site';
import { NAV_ITEMS, useSectionNav } from './nav';
import { useMotionSetting } from './motion';

export default function SiteFooter() {
  const { profile } = useContent();
  const goTo = useSectionNav();
  const motion = useMotionSetting();
  return (
    <footer className="s-footer">
      <div className="s-container s-footer__grid">
        <p>© {new Date().getFullYear()} {profile.name}</p>
        <ul className="s-footer__links">
          {NAV_ITEMS.filter((n) => n.id !== 'about' && n.id !== 'services').map((n) => (
            <li key={n.id}><a href={`/#${n.id}`} onClick={(e) => goTo(e, n.id)}>{n.label}</a></li>
          ))}
          <li><Link to="/projects">All projects</Link></li>
          <li><Link to="/services">Services</Link></li>
          <li><Link to="/about">About</Link></li>
          <li><Link to={profile.resume}>Résumé</Link></li>
          <li><Link to="/privacy">Privacy</Link></li>
          <li><a href={profile.github} target="_blank" rel="noreferrer">GitHub<span className="s-sr"> (opens in a new tab)</span></a></li>
          <li>
            <button type="button" className="s-footer__motion" aria-pressed={motion.paused} onClick={motion.toggle}>
              {motion.paused ? 'Play animation' : 'Pause animation'}
            </button>
          </li>
        </ul>
      </div>
    </footer>
  );
}
