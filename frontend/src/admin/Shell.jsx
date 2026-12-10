import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import Account from './Account';
import { useQuery } from './data';
import { AdminBoundary } from './Feedback';
import Overview from './Overview';
import Collection from './Collection';
import Editor from './Editor';
import Messages from './Messages';
import Errors from './Errors';
import ShortcutsSheet from './Shortcuts';
import { Icon } from '../components/site/Icons';
import { useTheme } from '../context/theme';
import { SITE_URL } from '../site';
import { SECTIONS, api, isTyping, sectionOf } from './shared';

const ICONS = { profile: 'user', about: 'file', projects: 'folder', experience: 'briefcase', education: 'graduation', services: 'layers', skills: 'code' };

/** The page name shown in the top bar, from the current admin path. */
function pageTitle(pathname) {
  const [, , first, second] = pathname.split('/');
  if (!first) return 'Overview';
  if (first === 'messages') return 'Messages';
  if (first === 'errors') return 'Site errors';
  const s = sectionOf(first);
  if (!s) return 'Admin';
  return second && !s.single ? `Edit ${s.label.toLowerCase().replace(/s$/, '')}` : s.label;
}

function NavItem({ to, icon, label, end, badge }) {
  return (
    <NavLink end={end} to={to} title={label}>
      <Icon name={icon} size={20} />
      <span className="adm-lbl">{label}</span>
      {badge ? <span className="adm-badge" aria-label={`${badge} unread`}>{badge}</span> : null}
    </NavLink>
  );
}

export default function Shell({ onSignOut, onExpired }) {
  const o = useQuery(api.content.overview, {});
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  // The drawer remembers the page it was opened on, so it closes by itself when the page changes.
  const [menuAt, setMenuAt] = useState(null);
  const [keys, setKeys] = useState(false);
  const closeKeys = useCallback(() => setKeys(false), []);
  const menuBtn = useRef(null);
  const nav = useRef(null);
  const title = pageTitle(pathname);
  const menu = menuAt === pathname;
  const setMenu = useCallback((open) => setMenuAt(open ? pathname : null), [pathname]);

  useEffect(() => { document.title = `${title} · Admin — Mehtab Akbar`; }, [title]);
  useEffect(() => { if (menu) nav.current?.querySelector('a')?.focus(); }, [menu]);

  // Ctrl/Cmd+S saves (the editor listens for adm:save); / focuses search; ? lists shortcuts; Esc closes the drawer.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        window.dispatchEvent(new Event('adm:save'));
        return;
      }
      if (e.key === 'Escape' && menu) { setMenu(false); menuBtn.current?.focus(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (e.key === '/') {
        const box = document.getElementById('adm-search');
        if (box) { e.preventDefault(); box.focus(); }
      } else if (e.key === '?') {
        e.preventDefault();
        setKeys(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu, setMenu]);

  const unread = o?.unread || 0;
  const inContent = SECTIONS.some((s) => pathname.startsWith(`/admin/${s.id}`));
  return (
    <div className="adm-shell">
      <aside id="adm-side" className={`adm-side adm-glass${menu ? ' is-open' : ''}`} aria-label="Admin menu">
        <Link to="/admin" className="adm-brand"><span className="adm-brand__mark" aria-hidden="true">M</span><span className="adm-lbl">Mehtab <em>Admin</em></span></Link>
        <nav id="adm-nav" ref={nav} aria-label="Admin">
          <p className="adm-grp">Workspace</p>
          <NavItem end to="/admin" icon="home" label="Overview" />
          <p className="adm-grp">Content</p>
          {SECTIONS.map((s) => <NavItem key={s.id} to={`/admin/${s.id}`} icon={ICONS[s.id] || 'file'} label={s.label} />)}
          <p className="adm-grp">Inbox</p>
          <NavItem to="/admin/messages" icon="mail" label="Messages" badge={unread} />
          <NavItem to="/admin/errors" icon="flag" label="Site errors" />
          <p className="adm-grp">You</p>
          <NavItem to="/admin/account" icon="user" label="Account" />
        </nav>
        <div className="adm-signout">
          <a href={SITE_URL} target="_blank" rel="noreferrer" title="View live site"><Icon name="external" size={20} /><span className="adm-lbl">View live site<span className="adm-sr"> (opens in a new tab)</span></span></a>
          <button type="button" className="adm-link adm-row-btn" onClick={() => setKeys(true)}><kbd aria-hidden="true">?</kbd><span className="adm-lbl">Keyboard shortcuts</span></button>
          <button type="button" className="adm-link adm-row-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}><Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} /><span className="adm-lbl">{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span></button>
          <button type="button" className="adm-link adm-row-btn" onClick={onSignOut} title="Sign out">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l4-4-4-4M14 12H4" /></svg>
            <span className="adm-lbl">Sign out</span>
          </button>
        </div>
      </aside>
      {menu && <div className="adm-scrim" aria-hidden="true" onClick={() => setMenu(false)} />}
      <div className="adm-col">
        <header className="adm-top adm-glass">
          <button ref={menuBtn} type="button" className="adm-iconbtn adm-menu-btn" aria-expanded={menu} aria-controls="adm-side" aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu(!menu)}>
            <Icon name={menu ? 'close' : 'menu'} size={20} />
          </button>
          <Link to="/admin" className="adm-brand adm-top__brand"><span className="adm-brand__mark" aria-hidden="true">M</span><span>Mehtab <em>Admin</em></span></Link>
          <button type="button" className="adm-iconbtn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} />
          </button>
        </header>
        <main className="adm-main">
          <AdminBoundary onExpired={onExpired}>
          <Routes>
            <Route index element={<Overview />} />
            <Route path="messages" element={<Messages />} />
            <Route path="errors" element={<Errors />} />
            <Route path="account" element={<Account />} />
            <Route path=":collection" element={<Collection />} />
            <Route path=":collection/:id" element={<Editor />} />
          </Routes>
          </AdminBoundary>
        </main>
      </div>
      <nav className="adm-tabbar adm-glass" aria-label="Quick">
        <NavLink end to="/admin"><Icon name="home" size={22} />Home</NavLink>
        <NavLink to="/admin/projects" className={({ isActive }) => (isActive || inContent ? 'active' : undefined)}><Icon name="folder" size={22} />Content</NavLink>
        <NavLink to="/admin/messages"><Icon name="mail" size={22} />{unread ? `Inbox (${unread})` : 'Inbox'}</NavLink>
        <NavLink to="/admin/errors"><Icon name="flag" size={22} />Errors</NavLink>
      </nav>
      <ShortcutsSheet open={keys} onClose={closeKeys} />
    </div>
  );
}
