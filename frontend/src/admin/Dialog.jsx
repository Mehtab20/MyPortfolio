import { useEffect, useRef } from 'react';

/**
 * A small modal for decisions: focus starts on the safest button, Esc or the
 * backdrop cancels, Tab stays inside, and focus returns where it was.
 * actions: [{ label, onClick, kind: 'primary' | 'danger' | undefined }]
 */
export default function Confirm({ title, children, actions, onCancel }) {
  const box = useRef(null);
  useEffect(() => {
    const back = document.activeElement;
    box.current?.querySelector('button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCancel(); return; }
      if (e.key !== 'Tab') return;
      const f = [...box.current.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]')];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); back?.focus?.(); };
  }, [onCancel]);
  return (
    <div className="adm-sheet-scrim" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div ref={box} className="adm-card adm-sheet" role="dialog" aria-modal="true" aria-labelledby="adm-dlg-t">
        <h2 id="adm-dlg-t">{title}</h2>
        <div className="adm-muted">{children}</div>
        <div className="adm-dlg-acts">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onCancel}>Cancel</button>
          {actions.map((a) => (
            <button key={a.label} type="button" className={`adm-btn${a.kind === 'danger' ? ' adm-btn--danger' : a.kind === 'primary' ? '' : ' adm-btn--ghost'}`} onClick={a.onClick} disabled={a.disabled}>{a.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
