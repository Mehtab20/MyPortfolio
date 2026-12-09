/*
 * /admin — manage everything on the site in realtime.
 *
 * Content lives in Convex. Edits are saved as drafts; Publish makes them live
 * for every visitor within a second. Publishing runs the same accuracy rules as
 * the build, and every published version is kept for undo.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConvexProvider, ConvexReactClient, useMutation, useQuery } from 'convex/react';
import { AdminFeedback } from './Feedback';
import Login from './Login';
import ConnectionBanner from './Connection';
import Shell from './Shell';
import { URL_, api, getToken, setStoredToken } from './shared';
import '../styles/site.css';
import './admin.css';

function Gate() {
  const [token, setToken] = useState(getToken);
  const valid = useQuery(api.auth.check, token ? { token } : 'skip');
  const logout = useMutation(api.auth.logout);
  const [notice, setNotice] = useState('');
  const signIn = (t) => { setStoredToken(t); setToken(t); setNotice(''); };
  const signOut = async () => { try { await logout({ token }); } catch { /* already gone */ } setStoredToken(''); setToken(''); };
  const onExpired = useCallback(() => {
    setStoredToken('');
    setToken('');
    setNotice('Your session ended. Sign in again; unsaved edits are kept in this browser.');
  }, []);

  if (!token || valid === false) return <Login onToken={signIn} notice={notice || (valid === false ? 'Your session ended. Sign in again.' : '')} />;
  if (valid === undefined) return <p className="adm-muted adm-pad">Loading…</p>;
  return <AdminFeedback onExpired={onExpired}><Shell token={token} onSignOut={signOut} onExpired={onExpired} /></AdminFeedback>;
}

export default function AdminApp() {
  const client = useMemo(() => (URL_ ? new ConvexReactClient(URL_) : null), []);
  useEffect(() => {
    document.title = 'Admin — Mehtab Akbar';
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex, nofollow';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
  return (
    <div className="site adm">
      {client ? (
        <ConvexProvider client={client}><ConnectionBanner /><Gate /></ConvexProvider>
      ) : (
        <p className="adm-pad">The admin needs a Convex deployment (VITE_CONVEX_URL). It’s set automatically on production builds.</p>
      )}
    </div>
  );
}
