import { useEffect, useState } from 'react';
import { useConnection } from './data';

// How long the server may be unreachable before we say so (short blips stay quiet).
const GRACE_MS = 8000;

/**
 * Tells you when the admin can't reach its server, instead of leaving screens
 * loading forever. Every request reports whether it got through; open screens
 * retry on their own when the tab is focused and every 30 seconds.
 */
export default function ConnectionBanner() {
  const conn = useConnection();
  const { online, everOnline } = conn;
  // The connection state this banner has waited out; a new outage starts a new wait.
  const [shownFor, setShownFor] = useState(null);
  useEffect(() => {
    if (online) return undefined;
    const timer = setTimeout(() => setShownFor(conn), GRACE_MS);
    return () => clearTimeout(timer);
  }, [online, conn]);
  if (online || shownFor !== conn) return null;
  return (
    <div className="adm-conn" role="alert">
      {!everOnline
        ? <><b>Can’t reach the admin server from this connection.</b> Check that you’re online, or try mobile data or another Wi-Fi, then reload.</>
        : <><b>Connection lost.</b> Changes you make now won’t save until it’s back; drafts are also kept in this browser.</>}
    </div>
  );
}
