import { useEffect, useState } from 'react';
import { useConvex } from 'convex/react';

// How long the connection may be down before we say so (short blips stay quiet).
const GRACE_MS = 8000;

/**
 * Tells you when the admin can't reach its server, instead of leaving screens
 * loading forever. A connection that was never made usually means the network
 * blocks it; one that dropped is retried by the client on its own.
 */
export default function ConnectionBanner() {
  const convex = useConvex();
  const [down, setDown] = useState(null); // null, or { never: boolean }
  useEffect(() => {
    let timer = null;
    const check = (s) => {
      if (s.isWebSocketConnected) { clearTimeout(timer); timer = null; setDown(null); return; }
      if (!timer) timer = setTimeout(() => setDown({ never: !convex.connectionState().hasEverConnected }), GRACE_MS);
    };
    check(convex.connectionState());
    const stop = convex.subscribeToConnectionState(check);
    return () => { stop(); clearTimeout(timer); };
  }, [convex]);
  if (!down) return null;
  return (
    <div className="adm-conn" role="alert">
      {down.never
        ? <><b>Can’t reach the admin server from this connection.</b> Your network may be blocking it. Try mobile data, another Wi-Fi, or a VPN, then reload.</>
        : <><b>Connection lost. Reconnecting…</b> Changes you make now are sent when it’s back; drafts are also kept in this browser.</>}
    </div>
  );
}
