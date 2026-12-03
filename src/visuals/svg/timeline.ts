import { C, W, h, txt, place, showEl, clip, type SBuilder } from './kit';
import { normTimeline } from './norm';

/** Lanes as bars that start and end over time (lifetimes, scopes, async tasks). */
export const timeline: SBuilder = (sc, p) => {
  const { ticks, lanes, events } = normTimeline(p);
  if (!events.length) return [];
  const g = sc.g, LX = lanes.length > 1 || lanes[0] ? 74 : 14, X0 = LX + 6, X1 = W - 16;
  const colW = ticks.length > 1 ? (X1 - X0) / (ticks.length - 1) : 0;
  const tx = (i: number) => (ticks.length > 1 ? X0 + i * colW : (X0 + X1) / 2);
  const laneH = Math.min(52, 170 / lanes.length), top = 44;
  const ly = (i: number) => top + i * laneH + laneH / 2;
  const cols = [C.purple, C.cyan, C.green, C.orange, C.red];
  const axisY = top + lanes.length * laneH + 10;
  h('line', { x1: X0, y1: axisY, x2: X1, y2: axisY, stroke: C.line, 'stroke-width': 2 }, g);
  ticks.forEach((t, i) => {
    h('line', { x1: tx(i), y1: top - 6, x2: tx(i), y2: axisY, stroke: C.line, 'stroke-dasharray': '3 5' }, g);
    txt(g, tx(i), axisY + 14, clip(t, Math.max(3, Math.floor((colW || 60) / 8))), { size: 14, mono: true, fill: C.dim, anchor: 'middle' });
  });
  lanes.forEach((l, i) => { if (l) txt(g, 8, ly(i), clip(l, 8), { size: 14, mono: true, fill: cols[i % 5], weight: 700 }); });
  const cursor = h('line', { class: 't', x1: 0, y1: top - 8, x2: 0, y2: axisY, stroke: C.orange, 'stroke-width': 3 }, g) as SVGElement;
  place(cursor, X0, 0); showEl(cursor, false);
  const bubble = h('g', { class: 't' }, g) as SVGGElement; showEl(bubble, false);
  const bRect = h('rect', { height: 24, rx: 8, fill: '#1f2937', stroke: C.orange }, bubble);
  const bText = txt(bubble, 0, 12, '', { size: 14, anchor: 'middle' });
  const bars: (SVGElement | undefined)[] = [];
  const startTick: number[] = [];
  return events.map((e, i) => ({
    t: `${e.t}: ${e.label || (e.role === 'start' ? 'starts' : e.role === 'end' ? 'ends' : 'event')}`,
    run() {
      const c = cols[e.lane % 5], x = tx(e.tick), y = ly(e.lane);
      place(cursor, x, 0); showEl(cursor, true);
      const lab = clip(e.label || e.t, 18), bw = Math.max(40, lab.length * 8.4 + 16);
      bText.textContent = lab; bRect.setAttribute('width', String(bw));
      bRect.setAttribute('x', String(-bw / 2)); place(bubble, Math.max(bw / 2 + 4, Math.min(W - bw / 2 - 4, x)), 6); showEl(bubble, true);
      if (e.role === 'start') {
        startTick[e.lane] = e.tick;
        const bar = h('rect', { class: 't', x: x, y: y - 11, width: 0, height: 22, rx: 11, fill: c, 'fill-opacity': 0.85 }, g);
        g.insertBefore(bar, cursor); bars[e.lane] = bar;
        bar.setAttribute('width', '22'); sc.pop(bar);
      } else if (e.role === 'mid' || e.role === 'end') {
        const bar = bars[e.lane];
        if (bar) { bar.style.transition = sc.fx ? 'width .6s cubic-bezier(.4,0,.2,1)' : 'none'; bar.setAttribute('width', String(Math.max(22, x - Number(bar.getAttribute('x')) + 0))); }
      }
      const dot = h('circle', { cx: x, cy: y, r: 7, fill: e.role === 'end' ? C.red : C.bg, stroke: e.role === 'end' ? C.red : C.text, 'stroke-width': 2.5 }, g);
      g.insertBefore(dot, cursor);
      sc.later(() => sc.pop(dot), 300);
      if (e.role === 'end' && bars[e.lane]) sc.later(() => sc.flash(bars[e.lane]!, C.red, c, 'fill', 600), 600);
    },
  }));
};
