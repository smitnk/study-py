import { C, CW, W, H, h, txt, place, showEl, clip, head, type SBuilder, type Step } from './kit';
import { normPipeline } from './norm';

/** Data flows through stages; a token travels along. Params stages[i].out (optional) = token text after that stage. */
export const pipeline: SBuilder = (sc, p) => {
  const { stages, item } = normPipeline(p);
  const n = stages.length;
  if (!n) return [];
  const g = sc.g, horiz = n <= 4;
  const bw = horiz ? (W - 16 - (n - 1) * 16) / n : 190, bh = horiz ? 74 : Math.min(40, 190 / n - 8);
  const gap = horiz ? 16 : Math.min(48, 200 / n);
  const cx = (i: number) => (horiz ? 8 + bw / 2 + i * (bw + gap) : W / 2 + 20);
  const cy = (i: number) => (horiz ? 104 : 54 + i * (bh + 12));
  const boxes = stages.map((s, i) => {
    const bg = h('g', {}, g);
    const r = h('rect', { class: 't', x: cx(i) - bw / 2, y: cy(i) - bh / 2, width: bw, height: bh, rx: 12, fill: C.panel, stroke: C.line, 'stroke-width': 2.5 }, bg) as SVGElement;
    const subOn = !!s.sub && (horiz || bh >= 34);
    txt(bg, cx(i), cy(i) - (subOn && horiz ? 11 : 0), clip(s.label, Math.floor((bw - 4) / 7.4)), { size: 14, anchor: 'middle', weight: 700, fill: C.text });
    if (subOn && horiz) txt(bg, cx(i), cy(i) + 12, clip(s.sub, Math.floor((bw - 6) / 8)), { size: 13, mono: true, anchor: 'middle', fill: C.cyan });
    if (subOn && !horiz) txt(bg, cx(i) + bw / 2 - 8, cy(i), clip(s.sub, 9), { size: 13, mono: true, anchor: 'end', fill: C.cyan });
    if (i < n - 1) {
      if (horiz) { const x1 = cx(i) + bw / 2, x2 = cx(i + 1) - bw / 2; h('line', { x1: x1 + 1, y1: cy(i), x2: x2 - 8, y2: cy(i), stroke: C.dim, 'stroke-width': 2.5 }, g); head(g, x2 - 1, cy(i), 'r', C.dim); }
      else { const y1 = cy(i) + bh / 2, y2 = cy(i + 1) - bh / 2; h('line', { x1: cx(i), y1: y1 + 1, x2: cx(i), y2: y2 - 8, stroke: C.dim, 'stroke-width': 2.5 }, g); head(g, cx(i), y2 - 1, 'd', C.dim); }
    }
    return r;
  });
  const startX = horiz ? 8 + bw / 2 : cx(0), startY = horiz ? 190 : 24;
  const tok = h('g', { class: 't' }, g) as SVGGElement;
  const tw = Math.max(36, Math.min(110, (item.length + 1) * CW + 14));
  const tr = h('rect', { x: -tw / 2, y: -13, width: tw, height: 26, rx: 13, fill: C.orange }, tok);
  const tt = txt(tok, 0, 0, clip(item, 12), { size: 14, mono: true, anchor: 'middle', fill: '#0b0f1a', weight: 700 });
  place(tok, startX, startY);
  const done = (i: number) => boxes.forEach((b, k) => { b.style.stroke = k === i ? C.purple : k < i ? C.green : C.line; b.style.fill = k === i ? '#1e1b4b' : C.panel; });
  const steps: Step[] = [{ t: `The item ${clip(item, 14)} waits at the start of the pipe`, run() { showEl(tok); sc.pop(tok); } }];
  stages.forEach((s, i) => steps.push({
    t: `${s.label}${s.sub ? ' (' + s.sub + ')' : ''}${s.out ? '  →  ' + s.out : ''}`,
    run() {
      place(tok, cx(i), horiz ? cy(i) + bh / 2 + 28 : cy(i)); if (!horiz) place(tok, cx(i) - bw / 2 - 30, cy(i));
      done(i);
      if (s.out) sc.later(() => { tt.textContent = clip(s.out, 12); sc.flash(tr, C.green, C.orange); }, 450);
    },
  }));
  steps.push({ t: 'Done. The item came out the other end', run() { done(n); place(tok, horiz ? W - 40 : cx(0), horiz ? 190 : H - 12); } });
  return steps;
};
