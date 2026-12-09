/*
 * Project editing in tabs, with a live preview of the home page card.
 * Each tab edits part of the same object through the generic FieldEditor, so
 * nothing about the data changes; keys no tab claims still show under
 * "Links & stack" so no field is ever hidden.
 */
import { useRef } from 'react';
import FieldEditor from './FieldEditor';
import { ProjectCard } from '../components/site/Work';
import { pictures } from './checks';

const TABS = [
  { id: 'card', label: 'Card', keys: ['title', 'slug', 'index', 'kind', 'year', 'status', 'role', 'summary', 'featured', 'repoPrivate'] },
  { id: 'case', label: 'Case study' },
  { id: 'pics', label: 'Pictures' },
  { id: 'diagram', label: 'Diagram', keys: ['diagram'] },
  { id: 'links', label: 'Links & stack', keys: ['links', 'stack'] },
];
const CLAIMED = new Set(['cover', 'caseStudy', ...TABS.flatMap((t) => t.keys || [])]);

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, o[k]]));

export function ProjectTabs({ value, onChange, path, tab, setTab, problemsByTab }) {
  const refs = useRef({});
  const onKey = (e, i) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = TABS[(i + d + TABS.length) % TABS.length].id;
    setTab(next);
    refs.current[next]?.focus();
  };
  const cs = value.caseStudy;
  const { gallery, ...csRest } = cs || {};
  const extra = Object.keys(value).filter((k) => !CLAIMED.has(k));
  let body;
  if (tab === 'card') body = <FieldEditor value={pick(value, TABS[0].keys)} onChange={(v) => onChange({ ...value, ...v })} path={path} />;
  if (tab === 'case') {
    body = cs
      ? <FieldEditor value={csRest} onChange={(v) => onChange({ ...value, caseStudy: { ...v, ...(gallery ? { gallery } : {}) } })} path={`${path}-caseStudy`} />
      : <p className="adm-hint">This project has no case study page; its card links to its first link instead.</p>;
  }
  if (tab === 'pics') {
    const pv = pick(value, ['cover']);
    if (gallery) pv.gallery = gallery;
    body = (
      <>
        <PictureStrip item={value} />
        {Object.keys(pv).length
          ? <FieldEditor value={pv} onChange={(v) => { const { gallery: g, ...rest } = v; onChange({ ...value, ...rest, ...(cs && g ? { caseStudy: { ...cs, gallery: g } } : {}) }); }} path={path} />
          : <p className="adm-hint">No pictures yet. The card shows the architecture diagram instead.</p>}
      </>
    );
  }
  if (tab === 'diagram') body = value.diagram ? <FieldEditor value={pick(value, ['diagram'])} onChange={(v) => onChange({ ...value, ...v })} path={path} /> : <p className="adm-hint">No diagram for this project.</p>;
  if (tab === 'links') body = <FieldEditor value={pick(value, [...TABS[4].keys, ...extra])} onChange={(v) => onChange({ ...value, ...v })} path={path} />;
  return (
    <>
      <div className="adm-ptabs" role="tablist" aria-label="Parts of the project">
        {TABS.map((t, i) => {
          const n = problemsByTab?.[t.id] || 0;
          return (
            <button key={t.id} ref={(el) => { refs.current[t.id] = el; }} type="button" role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="adm-tabpanel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)} onKeyDown={(e) => onKey(e, i)}>
              {t.label}{n ? <span className="adm-tabwarn" aria-label={`, ${n} to fix`}>{n}</span> : null}
            </button>
          );
        })}
      </div>
      <div id="adm-tabpanel" role="tabpanel" aria-labelledby={`tab-${tab}`}>{body}</div>
    </>
  );
}

function PictureStrip({ item }) {
  const list = pictures(item).filter((p) => p.src);
  if (!list.length) return null;
  return (
    <ul className="adm-pics" aria-label="Pictures in this project">
      {list.map((p) => (
        <li key={p.where + p.src} className={p.frame === 'desktop' ? 'is-desk' : undefined}>
          <img src={p.src} alt="" loading="lazy" />
          <span><b>{p.where}</b>{p.alt?.trim() ? <small>Alt text: {p.alt}</small> : <small className="adm-warn">No alt text yet</small>}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProjectPreview({ value }) {
  return (
    <div className="adm-card adm-preview">
      <h2>Preview</h2>
      <p className="adm-hint">The card on your home page, with your unsaved edits.</p>
      <div className="adm-preview__frame site"><ProjectCard p={value} preview /></div>
    </div>
  );
}
