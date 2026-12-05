import { useEffect, useRef } from 'react';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl';

const SHORTCUTS = [
  [`${MOD} + S`, 'Save draft (in the editor, also while typing)'],
  ['/', 'Jump to the search box'],
  ['?', 'Show this list'],
  ['Esc', 'Close this list, or clear the search'],
];

/** Keyboard shortcuts sheet: a small modal dialog. */
export default function ShortcutsSheet({ open, onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const back = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); back?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="adm-sheet-scrim" onClick={onClose}>
      <div className="adm-card adm-sheet" role="dialog" aria-modal="true" aria-labelledby="adm-keys-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="adm-keys-title">Keyboard shortcuts</h2>
        <dl className="adm-keys">
          {SHORTCUTS.map(([k, what]) => (
            <div key={k}><dt><kbd>{k}</kbd></dt><dd>{what}</dd></div>
          ))}
        </dl>
        <p className="adm-muted adm-small">Single-key shortcuts never fire while you type in a field, so they don’t clash with screen-reader keys in forms.</p>
        <button ref={closeRef} type="button" className="adm-btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
