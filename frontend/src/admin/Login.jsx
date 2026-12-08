import { useState } from 'react';
import { useMutation } from 'convex/react';
import { api } from './shared';
import { SITE_HOST } from '../site';

export default function Login({ onToken, notice }) {
  const login = useMutation(api.auth.login);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      const r = await login({ password: pw });
      if (r.ok) return onToken(r.token);
      setMsg({
        wrong_password: 'That password isn’t right.',
        locked: 'Too many attempts. Try again in 15 minutes.',
        not_configured: 'Admin isn’t set up yet: add ADMIN_PASSWORD (12+ characters) in the Convex dashboard.',
      }[r.error] || 'Couldn’t sign in.');
    } catch {
      setMsg('Couldn’t reach the server.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="adm-login">
      <form onSubmit={submit} className="adm-card adm-login__card">
        <p className="adm-eyebrow">{SITE_HOST}</p>
        <h1>Admin</h1>
        <div className="adm-field">
          <label htmlFor="adm-pw">Password</label>
          <input id="adm-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
        </div>
        {notice && !msg && <p className="adm-msg">{notice}</p>}
        <p className="adm-msg" role="alert">{msg}</p>
        <button className="adm-btn" disabled={busy || !pw}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
