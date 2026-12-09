import { Component, useCallback, useMemo, useRef, useState } from 'react';
import { Ctx, isAuthError } from './shared';

// Every write goes through run(): success and failure are always reported,
// and an expired session sends you to sign-in instead of failing silently.
export function AdminFeedback({ onExpired, children }) {
  const [t, setT] = useState(null);
  const timer = useRef(0);
  // An optional action (e.g. Undo) keeps the message up a little longer.
  const toast = useCallback((text, kind = 'ok', action = null) => {
    clearTimeout(timer.current);
    setT({ text, kind, action });
    timer.current = setTimeout(() => setT(null), kind === 'err' ? 8000 : action ? 7000 : 4000);
  }, []);
  const run = useCallback(async (fn, ok) => {
    try {
      const r = await fn();
      if (ok) toast(ok);
      return r;
    } catch (e) {
      console.error(e);
      if (isAuthError(e)) onExpired();
      else toast('That didn’t save. Check your connection and try again; your edits are still here.', 'err');
      return undefined;
    }
  }, [toast, onExpired]);
  const value = useMemo(() => ({ run, toast }), [run, toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className={`adm-toast${t ? ' is-on' : ''}${t?.kind === 'err' ? ' is-err' : ''}`} role={t?.kind === 'err' ? 'alert' : 'status'} aria-live="polite">
        {t?.text}
        {t?.action && <button type="button" className="adm-toast__act" onClick={() => { const a = t.action; setT(null); a.fn(); }}>{t.action.label}</button>}
      </div>
    </Ctx.Provider>
  );
}

// A query that fails (expired session, network) shows a way out, not a blank page.
export class AdminBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { if (isAuthError(error)) this.props.onExpired(); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="adm-card adm-pad" role="alert">
        <h1>This screen couldn’t load</h1>
        <p className="adm-muted">The server didn’t answer. Your drafts are saved on the server and in this browser.</p>
        <button type="button" className="adm-btn" onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
  }
}
