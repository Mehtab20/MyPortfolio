import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEdges, layoutTall, layoutWide, stepFrom } from '../../src/components/site/diagramLayout.js';

const columns = [
  { label: 'App', nodes: [{ t: 'A' }, { t: 'B', hot: true }] },
  { label: 'API', nodes: [{ t: 'C', hot: true, s: 'sub' }] },
  { label: 'Data', nodes: [{ t: 'D' }, { t: 'E' }] },
];

test('wide layout keeps nodes inside the 800 px drawing', () => {
  const L = layoutWide(columns);
  for (const n of L.nodes.flat()) assert.ok(n.x >= 0 && n.x + n.w <= L.W && n.y >= 0 && n.y + n.h <= L.H);
  assert.equal(L.dir, 'x');
});

test('narrow layout stacks columns top to bottom at 400 px', () => {
  const L = layoutTall(columns);
  assert.equal(L.W, 400);
  assert.equal(L.dir, 'y');
  const ys = L.nodes.map((col) => col[0].y);
  assert.ok(ys[0] < ys[1] && ys[1] < ys[2]);
});

test('edges: several nodes funnel into the next hub; one node fans out', () => {
  const e = buildEdges(layoutWide(columns));
  assert.equal(e.length, 2 + 2);
  assert.equal(e.filter((x) => x.hot).length, 1); // B → C, both hot
});

test('arrow keys wrap around; other keys do nothing', () => {
  const order = ['0-0', '0-1', '1-0'];
  assert.equal(stepFrom(order, '1-0', 'ArrowRight'), '0-0');
  assert.equal(stepFrom(order, '0-0', 'ArrowUp'), '1-0');
  assert.equal(stepFrom(order, '0-0', 'Tab'), null);
});
