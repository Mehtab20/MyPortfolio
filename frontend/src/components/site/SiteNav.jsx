import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from './Icons';
import { RESUME_PDF, PDF_NAME, NAV_ITEMS, useSectionNav } from './nav';
import { photoOf, useContent } from '../../data/site';


function Mark({ onClick }) {
  const { profile } = useContent();
  return (
    <Link to="/" className="s-mono-mark" onClick={onClick} aria-label={`${profile.name}, home`}>
      <span className="s-avatar-ring"><img className="s-avatar" src={photoOf(profile)} alt="" width="36" height="36" /></span>
      <span className="s-mono-mark__name">Mehtab <em>Akbar</em></span>
    </Link>
  );
}

/** Light / dark as two pressed-state buttons, like the reference. */
function ThemeSwitch({ isDark, toggleTheme }) {
  return (
    <div className="s-theme" role="group" aria-label="Colour theme">
      <button type="button" aria-pressed={!isDark} aria-label="Light theme" onClick={() => isDark && toggleTheme()}><Icon name="sun" /></button>
      <button type="button" aria-pressed={isDark} aria-label="Dark theme" onClick={() => !isDark && toggleTheme()}><Icon name="moon" /></button>
    </div>
  );
}

export default function SiteNav({ theme, toggleTheme }) {
  const location = useLocation();
  // The menu belongs to the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState(null);
  const open = openOn !== null && openOn === location.pathname;
  const setOpen = (v) => setOpenOn(v ? location.pathname : null);
  const [active, setActive] = useState('');
  const goTo = useSectionNav();
  const menuRef = useRef(null);
  const btnRef = useRef(null);
  const isHome = location.pathname === '/';
  const isDark = theme !== 'light';

  // Highlight the section in view on the landing page.
  useEffect(() => {
    if (!isHome || !('IntersectionObserver' in window)) return undefined;
    const els = NAV_ITEMS.map((n) => document.getElementById(n.id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [isHome]);

  // Full-screen menu: lock scroll, Escape closes, focus moves inside.
  useEffect(() => {
    if (!open) return undefined;
    const menu = menuRef.current;
    const btn = btnRef.current;
    document.body.style.overflow = 'hidden';
    // A modal drawer: everything behind it leaves the tab order and the accessibility tree.
    const behind = [...document.querySelectorAll('.s-skip, .s-nav, .site > main, .site > .s-footer, .s-totop')];
    behind.forEach((el) => { el.inert = true; });
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenOn(null);
    };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => menu?.querySelector('button, a')?.focus(), 60);
    return () => {
      document.body.style.overflow = '';
      behind.forEach((el) => { el.inert = false; });
      // Closing returns focus to the menu button (once it is focusable again).
      const a = document.activeElement;
      if (!a || a === document.body || menu?.contains(a)) btn?.focus();
      window.removeEventListener('keydown', onKey);
      clearTimeout(t);
    };
  }, [open]);

  const onItem = (e, id) => {
    if (!open) return goTo(e, id);
    e.preventDefault();
    setOpen(false);
    document.body.style.overflow = '';
    setTimeout(() => goTo(null, id), 30);
  };
  const current = (id) => (isHome && active === id ? 'true' : undefined);

  return (
    <>
      <header className="s-nav">
        <nav className="s-container s-nav__inner" aria-label="Main">
          <Mark onClick={(e) => isHome && onItem(e, 'top')} />
          <ul className="s-nav__links">
            {NAV_ITEMS.map((n) => (
              <li key={n.id}>
                <a href={`/#${n.id}`} className="s-nav__link" aria-current={current(n.id)} onClick={(e) => onItem(e, n.id)}>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="s-nav__actions">
            <ThemeSwitch isDark={isDark} toggleTheme={toggleTheme} />
            <a href={RESUME_PDF} download={PDF_NAME} className="s-btn s-btn--outline s-btn--sm s-nav__resume">Résumé <Icon name="download" /></a>
            <Link to="/admin" className="s-icon-btn s-icon-btn--plain s-nav__admin" aria-label="Admin sign-in" title="Admin sign-in"><Icon name="user" /></Link>
            <button
              ref={btnRef}
              type="button"
              className="s-icon-btn s-icon-btn--plain s-nav__menu-btn"
              aria-expanded={open}
              aria-controls="site-menu"
              aria-label="Open menu"
              onClick={() => setOpen(true)}
            >
              <Icon name="menu" />
            </button>
          </div>
        </nav>
      </header>

      <div className={`s-menu-scrim${open ? ' is-open' : ''}`} aria-hidden="true" onClick={() => setOpen(false)} />
      <div id="site-menu" ref={menuRef} className={`s-menu${open ? ' is-open' : ''}`} role="dialog" aria-modal="true" aria-label="Menu" aria-hidden={!open} inert={!open}>
        <div className="s-menu__head">
          <Mark onClick={(e) => onItem(e, 'top')} />
          <button type="button" className="s-icon-btn s-icon-btn--plain" onClick={() => setOpen(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>
        <nav className="s-menu__list" aria-label="Sections">
          {[{ id: 'top', label: 'Home', icon: 'home' }, ...NAV_ITEMS].map((n, i) => (
            <a key={n.id} href={n.id === 'top' ? '/' : `/#${n.id}`} className="s-menu__item" style={{ '--i': i }} aria-current={n.id === 'top' ? (isHome && !active ? 'true' : undefined) : current(n.id)} onClick={(e) => onItem(e, n.id)}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
              <span className="s-menu__arrow" aria-hidden="true">→</span>
            </a>
          ))}
        </nav>
        <div className="s-menu__foot">
          <Link to="/admin" className="s-menu__row" onClick={() => setOpen(false)}><Icon name="user" /> Admin <span className="s-menu__note">owner only</span></Link>
          <button type="button" className="s-menu__row s-menu__row--box" onClick={toggleTheme} aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
            <Icon name={isDark ? 'sun' : 'moon'} /> Toggle theme
          </button>
        </div>
      </div>
    </>
  );
}
