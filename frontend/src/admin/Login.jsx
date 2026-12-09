import { useState } from 'react';
import { useMutation } from 'convex/react';
import { api } from './shared';
import { Icon } from '../components/site/Icons';
import { SITE_HOST } from '../site';

// If the admin server hasn't answered by then, the network is most likely blocking it.
const WAIT_MS = 15000;
const UNREACHABLE = 'Can’t reach the admin server from this connection, so the password wasn’t checked. Your network may be blocking it: try mobile data, Wi-Fi, or a VPN, then sign in again.';

export default function Login({ onToken, notice }) {
  const login = useMutation(api.auth.login);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      let timer;
      const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), WAIT_MS); });
      const r = await Promise.race([login({ password: pw }), late]).finally(() => clearTimeout(timer));
      if (r.ok) return onToken(r.token);
      setMsg({
        wrong_password: 'That password isn’t right.',
        locked: 'Too many attempts. Try again in 15 minutes.',
        not_configured: 'Admin isn’t set up yet: add ADMIN_PASSWORD (12+ characters) in the Convex dashboard.',
      }[r.error] || 'Couldn’t sign in.');
    } catch {
      setMsg(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="adm-login">
      <form onSubmit={submit} className="adm-card adm-login__card">
        <p className="adm-brand" style={{ padding: 0 }}><span className="adm-brand__mark" aria-hidden="true">M</span><span>Mehtab <em>Admin</em></span></p>
        <h1>Sign in</h1>
        <p className="adm-muted" style={{ margin: 0 }}>Manage {SITE_HOST}</p>
        <div className="adm-field">
          <label htmlFor="adm-pw">Password</label>
          <div className="adm-pwrow">
            <input id="adm-pw" type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            <button type="button" className="adm-iconbtn" aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}><Icon name="eye" size={20} /></button>
          </div>
        </div>
        {notice && !msg && <p className="adm-msg">{notice}</p>}
        <p className="adm-msg" role="alert">{msg}</p>
        <button className="adm-btn" disabled={busy || !pw}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
