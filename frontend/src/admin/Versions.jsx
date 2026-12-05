import { when } from './shared';

/** Earlier published versions, newest first; Restore puts one back as a draft. */
export default function Versions({ versions, onRestore }) {
  return (
    <div className="adm-card">
      <h2>Versions</h2>
      {!versions?.length ? <p className="adm-muted adm-small">Earlier published versions appear here.</p> : (
        <ul className="adm-list">
          {versions.map((v) => (
            <li key={v._id}>
              <span>{when(v.at)}</span>
              <button type="button" className="adm-link" onClick={() => onRestore(v)}>Restore<span className="adm-sr"> version from {when(v.at)}</span></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
