import { useState } from 'react';
import { signIn, signUp } from './data';
import { HELP_URL } from './shared';
import { Icon } from '../components/site/Icons';
import { SITE_HOST } from '../site';

// If the server hasn't answered by then, the connection is most likely the problem.
const WAIT_MS = 15000;
const MESSAGES = {
  wrong: 'That email and password don’t match an account.',
  not_admin: 'That account can sign in, but it isn’t an admin of this site yet.',
  too_many: 'Too many attempts. Wait a few minutes, then try again.',
  unreachable: 'Can’t reach the sign-in server from this connection, so nothing was checked. Check that you’re online and try again.',
  failed: 'Couldn’t do that. Try again in a moment.',
  exists: 'There’s already an account with that email. Sign in instead.',
  weak: 'Use a longer password (at least 8 characters; 12 or more is better).',
  closed: 'New accounts are switched off for this site. Sign in with your existing account.',
};

const race = (p) => {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve({ ok: false, error: 'unreachable' }), WAIT_MS); });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
};

export default function Login({ onSignedIn, notice }) {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setInfo('');
    const r = await race(creating ? signUp(email.trim(), pw) : signIn(email.trim(), pw));
    setBusy(false);
    if (r.ok && (!creating || r.admin)) return onSignedIn();
    if (r.ok) {
      // Created, but not in the admins table yet.
      setCreating(false);
      setPw('');
      setInfo(`Account created for ${email.trim()}. Add it to the admins table (see the admin guide, “First sign-in”), then sign in here.`);
      return undefined;
    }
    setMsg(MESSAGES[r.error] || MESSAGES.failed);
    return undefined;
  };
  return (
    <main className="adm-login">
      <form onSubmit={submit} className="adm-card adm-login__card">
        <p className="adm-brand" style={{ padding: 0 }}><span className="adm-brand__mark" aria-hidden="true">M</span><span>Mehtab <em>Admin</em></span></p>
        <h1>{creating ? 'Create the admin account' : 'Sign in'}</h1>
        <p className="adm-muted" style={{ margin: 0 }}>Manage {SITE_HOST}</p>
        <div className="adm-field">
          <label htmlFor="adm-email">Email</label>
          <input id="adm-email" type="email" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
        </div>
        <div className="adm-field">
          <label htmlFor="adm-pw">Password</label>
          <div className="adm-pwrow">
            <input id="adm-pw" type={show ? 'text' : 'password'} autoComplete={creating ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} aria-describedby={creating ? 'adm-pw-hint' : undefined} />
            <button type="button" className="adm-iconbtn" aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}><Icon name="eye" size={20} /></button>
          </div>
          {creating && <p id="adm-pw-hint" className="adm-muted adm-small">At least 8 characters; 12 or more is better.</p>}
        </div>
        {notice && !msg && !info && <p className="adm-msg">{notice}</p>}
        {info && <p className="adm-msg" role="status">{info}</p>}
        <p className="adm-msg" role="alert">{msg}</p>
        <button className="adm-btn" disabled={busy || !email.trim() || !pw}>
          {busy ? (creating ? 'Creating…' : 'Signing in…') : creating ? 'Create account' : 'Sign in'}
        </button>
        <button type="button" className="adm-link" onClick={() => { setCreating(!creating); setMsg(''); setInfo(''); }}>
          {creating ? 'I already have an account' : 'First time here? Create the admin account'}
        </button>
        {creating && <a className="adm-link" href={`${HELP_URL}#first-sign-in`} target="_blank" rel="noreferrer">How the first sign-in works</a>}
      </form>
    </main>
  );
}
