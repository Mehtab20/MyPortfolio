import { useState } from 'react';
import { changePassword } from './data';

const MIN = 12;
const MESSAGES = {
  wrong: 'Your current password isn’t right.',
  weak: 'Neon Auth refused that password as too short. Use a longer one.',
  unreachable: 'Can’t reach the sign-in server. Nothing was changed; try again.',
  failed: 'Couldn’t change the password. Nothing was changed; try again.',
};

/** Account: change the admin password. */
export default function Account() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ text: '', ok: false });

  const problem = !next ? '' : next.length < MIN ? `Use at least ${MIN} characters.` : next === current ? 'Choose a password different from the current one.' : again && again !== next ? 'The two new passwords don’t match.' : '';
  const ready = current && next && again && !problem;

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setMsg({ text: '', ok: false });
    const r = await changePassword(current, next);
    setBusy(false);
    if (r.ok) {
      setCurrent(''); setNext(''); setAgain('');
      setMsg({ text: 'Password changed. Other devices have been signed out.', ok: true });
    } else setMsg({ text: MESSAGES[r.error] || MESSAGES.failed, ok: false });
  };
  const type = show ? 'text' : 'password';

  return (
    <>
      <header className="adm-head"><h1>Account</h1></header>
      <form className="adm-card adm-account" onSubmit={submit}>
        <h2>Change password</h2>
        <div className="adm-field">
          <label htmlFor="acc-current">Current password</label>
          <input id="acc-current" type={type} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="adm-field">
          <label htmlFor="acc-new">New password</label>
          <input id="acc-new" type={type} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} aria-describedby="acc-hint" />
          <p id="acc-hint" className="adm-hint">At least {MIN} characters. A few unrelated words work well.</p>
        </div>
        <div className="adm-field">
          <label htmlFor="acc-again">New password again</label>
          <input id="acc-again" type={type} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
        </div>
        <label className="adm-check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show passwords</label>
        {problem && <p className="adm-msg" role="alert">{problem}</p>}
        <p className="adm-msg" role="status">{msg.text}</p>
        <button className="adm-btn" disabled={busy || !ready}>{busy ? 'Changing…' : 'Change password'}</button>
      </form>
    </>
  );
}
