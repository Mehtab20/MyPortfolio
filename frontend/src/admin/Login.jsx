import { useState } from 'react';
import { useMutation } from 'convex/react';
import { api } from './shared';
import { Icon } from '../components/site/Icons';
import { SITE_HOST } from '../site';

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
