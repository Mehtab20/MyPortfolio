/*
 * Pure layout for the architecture diagram: node positions for wide
 * (left-to-right) and narrow (top-to-bottom) screens, and the edges between
 * columns. No React, so it is unit-tested directly.
 */
import { nodeId } from './diagramIds.js';

export function layoutWide(columns) {
  const W = 800;
  const mx = 36;
  const gap = 28;
  const colW = (W - mx * 2 - gap * (columns.length - 1)) / columns.length;
  const top = 128;
  // Height follows the tallest column, so the drawing has no dead space.
  const tallest = Math.max(...columns.map((c) => c.nodes.reduce((a, n) => a + (n.s ? 56 : 42) + 12, -12)));
  const H = Math.max(300, top + tallest + 48);
  const bottom = H - 48;
  const nodes = columns.map((col, ci) => {
    const x = mx + ci * (colW + gap);
    const hs = col.nodes.map((n) => (n.s ? 56 : 42));
    const vgap = 12;
    const total = hs.reduce((a, b) => a + b, 0) + vgap * (hs.length - 1);
    let y = top + (bottom - top - total) / 2;
    return col.nodes.map((n, ni) => {
      const r = { ...n, x, y, w: colW, h: hs[ni], showSub: true };
      y += hs[ni] + vgap;
      return r;
    });
  });
  const labels = columns.map((col, ci) => ({ text: col.label, x: mx + ci * (colW + gap), y: 100 }));
  return { W, H, nodes, labels, dir: 'x', fontScale: 1 };
}

export function layoutTall(columns) {
  const W = 400;
  const mx = 20;
  const perRow = 2;
  const gap = 10;
  const nodeW = (W - mx * 2 - gap * (perRow - 1)) / perRow;
  const nodeH = 40;
  let y = 64;
  const labels = [];
  const nodes = columns.map((col) => {
    labels.push({ text: col.label, x: mx, y: y + 4 });
    y += 18;
    const rows = Math.ceil(col.nodes.length / perRow);
    const placed = col.nodes.map((n, ni) => {
      const r = Math.floor(ni / perRow);
      const inRow = Math.min(perRow, col.nodes.length - r * perRow);
      const rowW = inRow * nodeW + (inRow - 1) * gap;
      const c = ni % perRow;
      return { ...n, x: (W - rowW) / 2 + c * (nodeW + gap), y: y + r * (nodeH + gap), w: nodeW, h: nodeH, showSub: false };
    });
    y += rows * nodeH + (rows - 1) * gap + 34;
    return placed;
  });
  return { W, H: y - 6, nodes, labels, dir: 'y', fontScale: 1.08 };
}

export function edgePath(a, b, dir) {
  if (dir === 'x') {
    const x1 = a.x + a.w;
    const y1 = a.y + a.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const mx = (x1 + x2) / 2;
    return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  }
  const x1 = a.x + a.w / 2;
  const y1 = a.y + a.h;
  const x2 = b.x + b.w / 2;
  const y2 = b.y;
  const my = (y1 + y2) / 2;
  return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
}


/**
 * Edges: a column with several nodes funnels into the next column's hub
 * (its hot node, or its first); a single-node column fans out to every node
 * of the next column. Edges between two hot nodes are animated.
 */
export function buildEdges(L) {
  const edges = [];
  for (let i = 0; i < L.nodes.length - 1; i++) {
    const cur = L.nodes[i];
    const next = L.nodes[i + 1];
    if (cur.length > 1) {
      const hi = Math.max(0, next.findIndex((n) => n.hot));
      cur.forEach((n, ni) => edges.push({ d: edgePath(n, next[hi], L.dir), hot: Boolean(n.hot && next[hi].hot), a: nodeId(i, ni), b: nodeId(i + 1, hi) }));
    } else {
      next.forEach((n, ni) => edges.push({ d: edgePath(cur[0], n, L.dir), hot: Boolean(cur[0].hot && n.hot), a: nodeId(i, 0), b: nodeId(i + 1, ni) }));
    }
  }
  return edges;
}


/** Next node id for an arrow key, wrapping around; null for other keys. */
export function stepFrom(order, id, key) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[key];
  if (!step) return null;
  return order[(order.indexOf(id) + step + order.length) % order.length];
}
