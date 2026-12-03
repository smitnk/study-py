import { C, CW, W, h, txt, head, clip, type SBuilder } from './kit';
import { normMemory, memorySteps, type HeapObj } from './norm';

const SX = 6, SW = 150, HX = 206, HW = 128, RH = 30;

function heapH(o: HeapObj) { return o.kind === 'dict' ? 22 + Math.max(1, o.items.length) * 22 : 22 + 32; }

/** Names -> arrows -> objects. Stack frames on the left, heap objects on the right. */
export const memory: SBuilder = (sc, p) => {
  const m = normMemory(p);
  const steps = memorySteps(m, p?.steps);
  const root = h('g', {}, sc.g) as SVGGElement;
  // layout: stack rows
  let y = 4;
  const rowY: number[][] = [], frameY: number[] = [];
  m.frames.forEach((f, fi) => { frameY[fi] = y; y += 26; rowY[fi] = f.vars.map((_, vi) => y + vi * RH); y += f.vars.length * RH + 10; });
  const stackH = y;
  let hy = 4; const heapY = m.heap.map((o) => { const v = hy; hy += heapH(o) + 14; return v; });
  const total = Math.max(stackH, hy);
  const k = Math.min(1, (H_AVAIL) / total);
  root.setAttribute('transform', `translate(${(W - W * k) / 2},0) scale(${k})`);
  // static frame boxes (hidden until first var)
  const frameG = m.frames.map((f, fi) => {
    const fg = h('g', { class: 't', style: 'opacity:0' }, root) as SVGGElement;
    h('rect', { x: SX, y: frameY[fi], width: SW, height: 26 + f.vars.length * RH + 4, rx: 10, fill: C.panel, stroke: C.cyan, 'stroke-opacity': 0.6 }, fg);
    txt(fg, SX + 10, frameY[fi] + 13, f.name, { size: 14, fill: C.cyan, weight: 700 });
    return fg;
  });
  const heapG: SVGGElement[] = [];
  const shown = new Set<number>();
  const showHeap = (hi: number) => {
    if (shown.has(hi)) return; shown.add(hi);
    const o = m.heap[hi], oy = heapY[hi];
    const g = h('g', {}, root) as SVGGElement;
    const bh = heapH(o);
    h('rect', { x: HX, y: oy, width: HW, height: bh, rx: 10, fill: C.panel, stroke: C.purple }, g);
    txt(g, HX + 10, oy + 11, o.kind, { size: 14, fill: C.purple, weight: 700 });
    if (o.kind === 'dict') o.items.forEach((it, i) => txt(g, HX + 10, oy + 32 + i * 22, clip(it, 14), { size: 14, mono: true }));
    else {
      const items = o.kind === 'str' || o.kind === 'String' ? [o.items.join('')] : o.items;
      const n = Math.min(items.length, 5) || 1, cw = o.kind === 'str' || o.kind === 'String' ? HW - 16 : Math.min(36, (HW - 16) / n);
      (items.length ? items.slice(0, 5) : ['']).forEach((it, i) => {
        h('rect', { x: HX + 8 + i * cw, y: oy + 22, width: cw - 2, height: 28, rx: 5, fill: '#1e1b4b', stroke: C.purple, 'stroke-opacity': 0.6 }, g);
        txt(g, HX + 8 + i * cw + (cw - 2) / 2, oy + 36, clip(it, Math.max(2, Math.floor((cw - 4) / CW))), { size: 14, mono: true, anchor: 'middle' });
      });
    }
    heapG[hi] = g; sc.pop(g, 420);
  };
  m.heap.forEach((_, hi) => { if (!m.frames.some((f) => f.vars.some((v) => v.ref === m.heap[hi].id))) showHeap(hi); }); // orphans
  const out = steps.map((s) => ({
    t: s.text,
    run() {
      const f = m.frames[s.f], v = f.vars[s.v], ry = rowY[s.f][s.v];
      frameG[s.f].style.opacity = '1';
      const g = h('g', {}, root) as SVGGElement;
      h('rect', { x: SX + 6, y: ry + 2, width: SW - 12, height: RH - 4, rx: 6, fill: '#1f2937' }, g);
      txt(g, SX + 14, ry + RH / 2, clip(v.name, 6), { size: 14, mono: true, fill: C.cyan, weight: 700 });
      if (v.ref) {
        h('circle', { cx: SX + SW - 20, cy: ry + RH / 2, r: 5, fill: C.orange }, g);
      } else txt(g, SX + SW - 12, ry + RH / 2, clip(v.value, 8), { size: 14, mono: true, anchor: 'end' });
      sc.pop(g, 320);
      if (v.ref) {
        const hi = m.heap.findIndex((o) => o.id === v.ref);
        if (s.newHeap >= 0) showHeap(hi);
        const x1 = SX + SW - 20, y1 = ry + RH / 2, x2 = HX - 2, y2 = heapY[hi] + 16;
        const path = h('path', { d: `M${x1} ${y1} C${x1 + 60} ${y1},${x2 - 40} ${y2},${x2} ${y2}`, fill: 'none', stroke: s.alias ? C.green : C.orange, 'stroke-width': 3, 'stroke-linecap': 'round' }, root);
        const hd = head(root, x2, y2, 'r', s.alias ? C.green : C.orange);
        sc.draw(path, 600); sc.fadeIn(hd, 500, 150);
      }
    },
  }));
  return out;
};
const H_AVAIL = 240;
