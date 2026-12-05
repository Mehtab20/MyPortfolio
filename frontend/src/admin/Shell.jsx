import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { AdminBoundary } from './Feedback';
import Overview from './Overview';
import Collection from './Collection';
import Editor from './Editor';
import Messages from './Messages';
import Errors from './Errors';
import ShortcutsSheet from './Shortcuts';
import { SECTIONS, api, isTyping } from './shared';

export default function Shell({ token, onSignOut, onExpired }) {
  const o = useQuery(api.content.overview, { token });
  const [menu, setMenu] = useState(false);
  const [keys, setKeys] = useState(false);
  const closeKeys = useCallback(() => setKeys(false), []);

  // Ctrl/Cmd+S saves (the editor listens for adm:save); / focuses search; ? lists shortcuts.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        window.dispatchEvent(new Event('adm:save'));
        return;
      }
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
  }, []);
  return (
    <div className="adm-shell">
      <aside className={`adm-side${menu ? ' is-open' : ''}`} aria-label="Admin menu">
        <div className="adm-side__top">
          <Link to="/admin" className="adm-brand">Mehtab <em>Admin</em></Link>
          <button type="button" className="adm-menu-btn" aria-expanded={menu} aria-controls="adm-nav" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button>
        </div>
        <nav id="adm-nav" aria-label="Admin" onClick={() => setMenu(false)}>
          <NavLink end to="/admin">Overview</NavLink>
          {SECTIONS.map((s) => <NavLink key={s.id} to={`/admin/${s.id}`}>{s.label}</NavLink>)}
          <NavLink to="/admin/messages">Messages {o?.unread ? <span className="adm-badge">{o.unread}</span> : null}</NavLink>
          <NavLink to="/admin/errors">Site errors</NavLink>
        </nav>
        <div className="adm-signout">
          <button type="button" className="adm-link" onClick={() => setKeys(true)}>Keyboard shortcuts <kbd>?</kbd></button>
          <button type="button" className="adm-link" onClick={onSignOut}>Sign out</button>
        </div>
      </aside>
      <main className="adm-main">
        <AdminBoundary onExpired={onExpired}>
        <Routes>
          <Route index element={<Overview token={token} />} />
          <Route path="messages" element={<Messages token={token} />} />
          <Route path="errors" element={<Errors token={token} />} />
          <Route path=":collection" element={<Collection token={token} />} />
          <Route path=":collection/:id" element={<Editor token={token} />} />
        </Routes>
        </AdminBoundary>
      </main>
      <ShortcutsSheet open={keys} onClose={closeKeys} />
    </div>
  );
}
