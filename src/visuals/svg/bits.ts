import { C, W, h, txt, type SBuilder, type Step } from './kit';
import { normBits, applyOp, hex, opLabel, opHelp, maskBits } from './norm';

/** Register bits as LEDs; each op flips bits with animation. Shows hex and decimal. */
export const bits: SBuilder = (sc, p) => {
  const { width, value, ops } = normBits(p);
  const g = sc.g, rows = width / 8, ledR = rows > 2 ? 11 : 15, pitch = rows > 2 ? 36 : 41, x0 = (W - 8 * pitch) / 2 + pitch / 2;
  const rowH = rows > 2 ? 36 : rows > 1 ? 52 : 62, y0 = rows > 2 ? 20 : rows > 1 ? 34 : 52;
  const pos = (b: number) => { const col = width - 1 - b, r = Math.floor(col / 8); return { x: x0 + (col % 8) * pitch, y: y0 + r * rowH }; };
  const leds: { c: SVGElement; ring: SVGElement }[] = [];
  for (let b = 0; b < width; b++) {
    const { x, y } = pos(b);
    const ring = h('circle', { class: 't', cx: x, cy: y, r: ledR + 6, fill: 'none', stroke: C.cyan, 'stroke-width': 3 }, g) as SVGElement; ring.style.opacity = '0';
    const c = h('circle', { class: 't', cx: x, cy: y, r: ledR, fill: C.off, stroke: C.line, 'stroke-width': 2 }, g) as SVGElement;
    if (rows <= 2) txt(g, x, y + ledR + 11, String(b), { size: 13, mono: true, fill: C.dim, anchor: 'middle' });
    else if (b % 8 === 7) txt(g, x - ledR - 5, y, String(b), { size: 13, mono: true, fill: C.dim, anchor: 'end' });
    else if (b % 8 === 0) txt(g, x + ledR + 5, y, String(b), { size: 13, mono: true, fill: C.dim });
    leds.push({ c, ring });
  }
  const ry = y0 + rows * rowH + (rows > 2 ? 2 : rows > 1 ? 6 : 14);
  const hexT = txt(g, W / 2, ry + 8, '', { size: 20, mono: true, anchor: 'middle', weight: 700 });
  const opT = txt(g, W / 2, ry + 36, '', { size: 16, mono: true, anchor: 'middle', fill: C.cyan });
  const warn = txt(g, W / 2, ry + 60, '', { size: 14, anchor: 'middle', fill: C.red, weight: 700 });
  let cur = value;
  const bitOf = (v: number, b: number) => Math.floor(v / 2 ** b) % 2 === 1;
  const paint = (v: number, flashFrom?: number) => {
    for (let b = 0; b < width; b++) {
      const on = bitOf(v, b), l = leds[b].c, changed = flashFrom != null && bitOf(flashFrom, b) !== on;
      l.style.fill = on ? C.green : C.off; l.style.stroke = on ? '#a7f3d0' : C.line;
      if (changed) sc.flash(l, C.orange, on ? C.green : C.off, 'fill', 800);
    }
    hexT.textContent = `${hex(v, width)} = ${v}`;
  };
  paint(cur);
  const steps: Step[] = [{ t: `A ${width}-bit register. Green LED = 1. Grey = 0`, run() { opT.textContent = ''; warn.textContent = ''; } }];
  ops.forEach((o) => {
    const r = applyOp(width, cur, o.op, o.arg), from = cur, to = r.value;
    cur = to;
    steps.push({
      t: opHelp(o.op),
      run() {
        opT.textContent = opLabel(o.op, o.arg, width); warn.textContent = '';
        const m = maskBits(o.op, o.arg, width);
        m.forEach((b) => { leds[b].ring.style.opacity = '1'; });
        sc.later(() => {
          m.forEach((b) => { leds[b].ring.style.opacity = '0'; });
          paint(to, from);
          if (r.lost) warn.textContent = o.op === '<<' || o.op === '>>' ? 'Bits fell off the end and were lost!' : 'Overflow! The number wrapped around';
        }, m.length ? 600 : 150);
      },
    });
  });
  return steps;
};
