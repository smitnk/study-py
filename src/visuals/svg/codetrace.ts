import { C, CW, W, h, txt, place, showEl, codePanel, type SBuilder, type Step } from './kit';
import { normTrace, traceCaption, appendOut } from './norm';

const ROWS = 5, VY = 124, OY = 194;
interface Chip { g: SVGGElement; val: SVGTextElement; rect: SVGElement; w: number; v: string }

/** Python-Tutor style step debugger: code + arrow cursor, variable chips, typed console. */
export const codeTrace: SBuilder = (sc, p) => {
  const { lines, steps } = normTrace(p);
  const g = sc.g;
  const code = codePanel(g, 4, 4, W - 8, ROWS, lines);
  h('rect', { x: 4, y: VY, width: W - 8, height: 66, rx: 10, fill: C.panel, stroke: C.line }, g);
  txt(g, 14, VY + 11, 'VARIABLES', { size: 12, fill: C.dim, weight: 700 });
  h('rect', { x: 4, y: OY, width: W - 8, height: 46, rx: 10, fill: '#05080f', stroke: C.line }, g);
  txt(g, 14, OY + 11, 'OUTPUT', { size: 12, fill: C.dim, weight: 700 });
  const o1 = txt(g, 14, OY + 26, '', { size: 14, mono: true, fill: C.green });
  const o2 = txt(g, 14, OY + 40, '', { size: 14, mono: true, fill: C.green });
  const chips = new Map<string, Chip>();
  let prev: Record<string, string> = {}, outLines: string[] = [];

  const layout = () => {
    let x = 10, row = 0;
    for (const c of chips.values()) {
      if (x + c.w > W - 8 && x > 10) { x = 10; row++; }
      place(c.g, x, VY + 30 + row * 25); x += c.w + 8;
    }
  };
  const render = (s: (typeof steps)[number]) => {
    for (const k of [...chips.keys()]) if (!(k in s.vars)) { const c = chips.get(k)!; showEl(c.g, false); chips.delete(k); sc.later(() => c.g.remove(), 350); }
    for (const k of Object.keys(s.vars)) {
      const v = s.vars[k].length > 18 ? s.vars[k].slice(0, 17) + '…' : s.vars[k];
      const w = (k.length + 3 + v.length) * CW + 16;
      let c = chips.get(k);
      if (!c) {
        const og = h('g', { class: 't' }, g) as SVGGElement; showEl(og, false);
        const ig = h('g', {}, og);
        const rect = h('rect', { x: 0, y: -11, width: w, height: 22, rx: 7, fill: '#1e1b4b', stroke: C.purple }, ig);
        txt(ig, 8, 0, k + ' =', { size: 14, mono: true, fill: C.cyan });
        const val = txt(ig, 8 + (k.length + 3) * CW, 0, v, { size: 14, mono: true });
        c = { g: og, val, rect, w, v };
        chips.set(k, c); place(og, 10, VY + 30);
        sc.later(() => { showEl(og, true); sc.pop(ig); }, 0);
      } else if (c.v !== v) {
        c.v = v; c.w = w; c.rect.setAttribute('width', String(w)); c.val.textContent = v;
        sc.flash(c.val, C.orange, C.text); sc.flash(c.rect, C.orange, C.purple, 'stroke');
      }
    }
    layout();
  };
  const out: Step[] = steps.map((s) => ({
    t: traceCaption(lines, s, prev),
    run() {
      code.setLine(s.line - 1);
      render(s);
      if (s.out) {
        outLines = appendOut(outLines, s.out);
        const l = outLines.slice(-2); const last = l[l.length - 1] ?? '';
        if (l.length > 1) { o1.textContent = l[0]; sc.type(o2, last); } else { o2.textContent = ''; sc.type(o1, last); }
      }
      prev = s.vars;
    },
  }));
  // captions are computed lazily relative to the previous step
  let pv: Record<string, string> = {};
  steps.forEach((s, i) => { out[i].t = traceCaption(lines, s, pv); pv = s.vars; });
  return out;
};
