/*
 * /admin — manage everything on the site.
 *
 * Content lives in Postgres (Neon) behind the /api/admin functions; sign-in is
 * Neon Auth through /api/auth. Edits are saved as drafts; Publish makes them
 * live (visitors see them on their next page load). Publishing runs the same
 * accuracy rules as the build, and every replaced version is kept for undo.
 */
import { useCallback, useEffect, useState } from 'react';
import { AdminFeedback } from './Feedback';
import Login from './Login';
import ConnectionBanner from './Connection';
import Shell from './Shell';
import { checkSession, signOut as endSession } from './data';
import '../styles/site.css';
import './admin.css';

const EXPIRED = 'Your session ended. Sign in again; unsaved edits are kept in this browser.';

function Gate() {
  // undefined = checking, false = signed out, true = signed in
  const [signedIn, setSignedIn] = useState(undefined);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let alive = true;
    checkSession().then((ok) => alive && setSignedIn(ok), () => alive && setSignedIn(false));
    return () => { alive = false; };
  }, []);
  const signIn = () => { setNotice(''); setSignedIn(true); };
  const signOut = async () => { await endSession(); setSignedIn(false); };
  const onExpired = useCallback(() => { setNotice(EXPIRED); setSignedIn(false); }, []);

  if (signedIn === undefined) return <p className="adm-muted adm-pad">Loading…</p>;
  if (!signedIn) return <Login onSignedIn={signIn} notice={notice} />;
  return <AdminFeedback onExpired={onExpired}><Shell onSignOut={signOut} onExpired={onExpired} /></AdminFeedback>;
}

export default function AdminApp() {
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
      <ConnectionBanner />
      <Gate />
    </div>
  );
}
