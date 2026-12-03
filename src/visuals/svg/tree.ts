import { C, CW, W, h, txt, clip, type SBuilder } from './kit';
import { normTree } from './norm';

/** Tree (call stack, inheritance, AST, match arms): nodes appear in depth-first order. */
export const tree: SBuilder = (sc, p) => {
  const { nodes, leaves, maxDepth } = normTree(p);
  const g = sc.g, slot = (W - 16) / leaves, lvl = Math.min(58, 200 / (maxDepth + 1));
  const px = (n: { x: number }) => 8 + (n.x + 0.5) * slot, py = (n: { depth: number }) => 26 + n.depth * lvl;
  const maxc = Math.max(3, Math.floor((Math.max(slot, 52) - 12) / CW));
  const els = nodes.map((n, i) => {
    const lab = clip(n.label, Math.min(maxc, 14)), w = Math.max(30, lab.length * CW + 14);
    const edge = n.parent >= 0 ? h('path', { class: 't', d: `M${px(nodes[n.parent])} ${py(nodes[n.parent]) + 14} C${px(nodes[n.parent])} ${py(n) - 20},${px(n)} ${py(n) - 24},${px(n)} ${py(n) - 14}`, fill: 'none', stroke: C.dim, 'stroke-width': 2.5 }, g) as SVGElement : undefined;
    const ng = h('g', { class: 't' }, g) as SVGGElement;
    const r = h('rect', { class: 't', x: px(n) - w / 2, y: py(n) - 14, width: w, height: 28, rx: 14, fill: '#1e1b4b', stroke: C.purple, 'stroke-width': 2.5 }, ng) as SVGElement;
    txt(ng, px(n), py(n), lab, { size: 14, mono: true, anchor: 'middle', weight: 700 });
    ng.style.opacity = '0'; if (edge) edge.style.opacity = '0';
    void i;
    return { ng, r, edge };
  });
  return nodes.map((n, i) => ({
    t: n.parent < 0 ? `Start at the top: ${n.label}` : `Go down to ${n.label}  (from ${nodes[n.parent].label})`,
    run() {
      els.forEach((e, k) => { if (k < i) { e.r.style.stroke = C.dim; e.r.style.fill = C.panel; } });
      const e = els[i]; e.r.style.stroke = C.orange; e.r.style.fill = '#431407';
      if (e.edge) { e.edge.style.opacity = '1'; sc.draw(e.edge, 450); }
      sc.later(() => { e.ng.style.opacity = '1'; sc.pop(e.ng); }, e.edge ? 250 : 0);
    },
  }));
};
