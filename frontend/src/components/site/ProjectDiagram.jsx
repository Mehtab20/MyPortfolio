import { useId, useMemo } from 'react';
import { useMediaQuery } from './hooks';
import { nodeId } from './diagramIds';
import { buildEdges, layoutTall, layoutWide, stepFrom } from './diagramLayout';

/*
 * Architecture schematic for a project, drawn from its `diagram` data.
 * Wide screens get a left-to-right flow; narrow screens get a top-to-bottom
 * version with larger type so it stays legible on a phone.
 */

function Placeholder() {
  return (
    <div className="s-placeholder" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6" />
      </svg>
    </div>
  );
}

/** One node: box, "hot" dot, title and (wide screens) subtitle. */
function NodeShape({ n, cls, fs }) {
  return (
    <>
      <rect className={cls} x={n.x} y={n.y} width={n.w} height={n.h} rx="9" />
      {n.hot && <circle className="pv-dot" cx={n.x + n.w - 12} cy={n.y + 12} r="3" />}
      <text className="pv-node-text" x={n.x + 12} y={n.y + (n.s && n.showSub ? 23 : n.h / 2 + 4.5)} style={{ fontSize: 13 * fs }}>
        {n.t}
      </text>
      {n.s && n.showSub && (
        <text className="pv-node-sub" x={n.x + 12} y={n.y + 41}>
          {n.s}
        </text>
      )}
    </>
  );
}

/**
 * `selected` + `onSelect` make the nodes keyboard-focusable buttons; without
 * them the diagram is a static picture.
 */
export default function ProjectDiagram({ project, hideCaption = false, selected = null, onSelect = null }) {
  const narrow = useMediaQuery('(max-width: 640px)');
  const titleId = useId();
  const { diagram } = project;
  const interactive = typeof onSelect === 'function';

  const L = useMemo(
    () => (diagram ? (narrow ? layoutTall(diagram.columns) : layoutWide(diagram.columns)) : null),
    [diagram, narrow],
  );

  if (!diagram || !L) return <Placeholder />;

  const edges = buildEdges(L);
  const fs = L.fontScale;
  const flat = L.nodes.flatMap((col, ci) => col.map((n, ni) => ({ ...n, id: nodeId(ci, ni), col: diagram.columns[ci].label })));
  const linked = new Set(selected ? edges.filter((e) => e.a === selected || e.b === selected).flatMap((e) => [e.a, e.b]) : []);
  const order = flat.map((n) => n.id);

  const onKey = (e, id) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(id);
      return;
    }
    const next = stepFrom(order, id, e.key);
    if (!next) return;
    e.preventDefault();
    onSelect(next);
    e.currentTarget.ownerSVGElement?.querySelector(`[data-node="${next}"]`)?.focus();
  };

  return (
    <svg
      viewBox={`0 0 ${L.W} ${L.H}`}
      role={interactive ? 'group' : 'img'}
      aria-labelledby={titleId}
      preserveAspectRatio="xMidYMid meet"
      className={`${interactive ? 'pv-interactive' : ''}${selected ? ' pv-has-sel' : ''}`}
    >
      <title id={titleId}>
        {`${project.title} architecture: ${diagram.columns.map((c) => `${c.label} (${c.nodes.map((n) => n.t).join(', ')})`).join(' → ')}`}
      </title>
      <rect className="pv-bg" x="0" y="0" width={L.W} height={L.H} />
      {L.dir === 'x' &&
        Array.from({ length: 9 }).map((_, i) => (
          <line key={i} className="pv-grid" x1={(L.W / 8) * i} y1="0" x2={(L.W / 8) * i} y2={L.H} opacity="0.5" />
        ))}
      {!hideCaption && (
        <text className="pv-caption" x={L.dir === 'x' ? 36 : 20} y={L.dir === 'x' ? 48 : 34} style={{ fontSize: 10.5 * fs }}>
          {project.index} — {diagram.caption}
        </text>
      )}
      {L.labels.map((l) => (
        <text key={l.text} className="pv-col-label" x={l.x} y={l.y} style={{ fontSize: 10.5 * fs }}>
          {l.text}
        </text>
      ))}
      {edges.map((e, i) => {
        const on = selected && (e.a === selected || e.b === selected);
        return <path key={i} className={`pv-edge${e.hot ? ' pv-edge--hot' : ''}${on ? ' pv-edge--on' : ''}`} d={e.d} />;
      })}
      {flat.map((n) => {
        const sel = n.id === selected;
        const cls = `pv-node${n.hot ? ' pv-node--hot' : ''}${sel ? ' pv-node--sel' : ''}`;
        const body = <NodeShape n={n} cls={cls} fs={fs} />;
        if (!interactive) return <g key={n.id}>{body}</g>;
        return (
          <g
            key={n.id}
            data-node={n.id}
            className={`pv-hit${sel ? ' is-sel' : ''}${selected && !sel && !linked.has(n.id) ? ' is-dim' : ''}`}
            role="button"
            tabIndex={sel || (!selected && n.id === order[0]) ? 0 : -1}
            aria-pressed={sel}
            onClick={() => onSelect(n.id)}
            onKeyDown={(e) => onKey(e, n.id)}
          >
            {body}
          </g>
        );
      })}
    </svg>
  );
}
