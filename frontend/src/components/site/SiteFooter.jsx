import { Link } from 'react-router-dom';
import { useContent } from '../../data/site';
import { NAV_ITEMS, useSectionNav } from './SiteNav';

export default function SiteFooter() {
  const { profile } = useContent();
  const goTo = useSectionNav();
  return (
    <footer className="s-footer">
      <div className="s-container s-footer__grid">
        <p>© {new Date().getFullYear()} {profile.name}</p>
        <ul className="s-footer__links">
          {NAV_ITEMS.map((n) => (
            <li key={n.id}><a href={`/#${n.id}`} onClick={(e) => goTo(e, n.id)}>{n.label}</a></li>
          ))}
          <li><Link to={profile.resume}>Résumé</Link></li>
          <li><a href={profile.github} target="_blank" rel="noreferrer">GitHub<span className="s-sr"> (opens in a new tab)</span></a></li>
        </ul>
      </div>
    </footer>
  );
}
