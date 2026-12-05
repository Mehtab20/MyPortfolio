import { useEffect, useMemo, useState } from 'react';

/**
 * Unsaved edits are copied to this browser (debounced), so a closed tab or an
 * expired session loses nothing; leaving the page with unsaved edits warns.
 */
export function useLocalBackup(id, dirty, local, updatedAt) {
  const backupKey = `mehtab-admin-backup:${id}`;
  const [dismissed, setDismissed] = useState(0);
  const backup = useMemo(() => {
    if (dirty) return null;
    try {
      const b = JSON.parse(localStorage.getItem(backupKey) || 'null');
      return b && b.at > updatedAt && b.at > dismissed ? b : null;
    } catch { return null; }
  }, [backupKey, updatedAt, dirty, dismissed]);
  useEffect(() => {
    if (!dirty || !local) return undefined;
    const h = setTimeout(() => {
      try { localStorage.setItem(backupKey, JSON.stringify({ at: Date.now(), draft: local })); } catch { /* storage full */ }
    }, 400);
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => { clearTimeout(h); window.removeEventListener('beforeunload', warn); };
  }, [dirty, local, backupKey]);
  const clearBackup = () => { try { localStorage.removeItem(backupKey); } catch { /* ignore */ } setDismissed(Date.now()); };
  return { backup, clearBackup };
}
