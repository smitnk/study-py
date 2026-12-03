import { C, W, h, txt, place, showEl, type SBuilder, type Step } from './kit';
import { normWave, convValid, convTerms, fmtN } from './norm';

/** EE signals: sampled signal as a tensor, and a kernel sliding over it (convolution). */
export const wave: SBuilder = (sc, p) => {
  const { kind, values, kernel } = normWave(p);
  const g = sc.g, n = values.length;
  if (!n) return [];
  const X0 = 22, X1 = W - 14, dx = (X1 - X0) / n, sx = (i: number) => X0 + (i + 0.5) * dx;
  const stems = (vals: number[], y0: number, hh: number, col: string, off = 0, dxx = dx, xs = (i: number) => sx(i + off)) => {
    const mx = Math.max(1, ...values.map(Math.abs), ...vals.map(Math.abs)), out: { line: SVGElement; dot: SVGElement; lab?: SVGElement }[] = [];
    h('line', { x1: X0 - 6, y1: y0, x2: X1, y2: y0, stroke: C.line, 'stroke-width': 2 }, g);
    vals.forEach((v, i) => {
      const x = xs(i), y = y0 - (v / mx) * hh;
      const line = h('line', { class: 't', x1: x, y1: y0, x2: x, y2: y, stroke: col, 'stroke-width': 3, 'stroke-linecap': 'round' }, g) as SVGElement;
      const dot = h('circle', { class: 't', cx: x, cy: y, r: 5.5, fill: col }, g) as SVGElement;
      showEl(line, false); showEl(dot, false);
      let lab: SVGElement | undefined;
      if (vals.length <= 12 && dxx >= 20 && (kind === 'samples' || kind === 'conv')) { lab = txt(g, x, v >= 0 ? y - 12 : y + 13, fmtN(v), { size: 14, mono: true, anchor: 'middle' }); showEl(lab, false); lab.classList.add('t'); }
      out.push({ line, dot, lab });
    });
    return out;
  };
  const reveal = (s: { line: SVGElement; dot: SVGElement; lab?: SVGElement }, d = 0) => sc.later(() => { showEl(s.line); showEl(s.dot); sc.pop(s.dot); if (s.lab) showEl(s.lab); }, d);

  if (kind !== 'conv') {
    const y0 = 100, hh = 62;
    // smooth curve for sine/square
    const mx = Math.max(1, ...values.map(Math.abs));
    const pts = values.map((v, i) => `${i ? 'L' : 'M'}${sx(i)} ${y0 - (v / mx) * hh}`).join(' ');
    const curve = h('path', { d: kind === 'square' ? pts.replace(/L/g, 'L') : pts, fill: 'none', stroke: C.cyan, 'stroke-width': 3, 'stroke-linejoin': 'round' }, g);
    if (kind === 'sine') curve.setAttribute('d', smooth(values.map((v, i) => [sx(i), y0 - (v / mx) * hh])));
    if (kind === 'square') curve.setAttribute('d', stepPath(values.map((v, i) => [X0 + i * dx, y0 - (v / mx) * hh]), X1));
    curve.style.opacity = '0'; (curve as SVGElement).classList.add('t');
    const st = stems(values, y0, hh, C.green);
    txt(g, X0 - 6, 18, 'time →', { size: 14, fill: C.dim, anchor: 'start' });
    const arrBox = h('g', { class: 't' }, g) as SVGGElement; showEl(arrBox, false);
    const text = '[' + values.slice(0, 8).map(fmtN).join(', ') + (n > 8 ? ', …' : '') + ']';
    h('rect', { x: 8, y: 190, width: W - 16, height: 40, rx: 10, fill: C.panel, stroke: C.purple }, arrBox);
    txt(arrBox, W / 2, 210, text.length > 36 ? text.slice(0, 35) + '…]' : text, { size: 14, mono: true, anchor: 'middle', fill: C.green });
    const hd = kind === 'samples' ? 'These numbers are a signal. A tensor is a list of samples' : 'Pick the signal height at every tick';
    return [
      { t: kind === 'samples' ? 'A signal is a height over time' : kind === 'square' ? 'A square wave jumps between two levels' : 'A sine wave rises and falls smoothly', run() { showEl(curve); sc.draw(curve, 900); } },
      { t: 'We measure the height at equal ticks. Each measure is a sample', run() { st.forEach((s, i) => reveal(s, i * 90)); } },
      { t: hd, run() { showEl(arrBox); sc.pop(arrBox); } },
    ] as Step[];
  }

  // convolution
  const k = kernel.length, m = n - k + 1, y = convValid(values, kernel);
  const y0a = 78, y0b = 190, hh = 34;
  txt(g, 8, 12, 'signal x', { size: 14, fill: C.cyan, weight: 700 });
  txt(g, 8, 234, 'output y', { size: 14, fill: C.green, weight: 700 });
  const sx0 = stems(values, y0a, hh, C.cyan);
  const sy = stems(y, y0b, 28, C.green, 0, dx, (i) => sx(i + (k - 1) / 2));
  sx0.forEach((s) => { showEl(s.line); showEl(s.dot); if (s.lab) showEl(s.lab); });
  const win = h('rect', { class: 't', x: 0, y: 24, width: k * dx, height: y0a - 24 + 20, rx: 8, fill: C.purple, 'fill-opacity': 0.22, stroke: C.purple, 'stroke-width': 2.5 }, g) as SVGElement;
  place(win, X0, 0); showEl(win, false);
  const kg = h('g', { class: 't' }, g) as SVGGElement; showEl(kg, false);
  const wts: SVGElement[] = kernel.map((w, j) => txt(kg, 0, 116, fmtN(w), { size: 14, mono: true, anchor: 'middle', fill: C.orange, weight: 700 }));
  const place_k = (i: number) => wts.forEach((t, j) => { t.setAttribute('x', String(sx(i + j))); });
  place_k(0);
  const formula = txt(g, W / 2, 132, '', { size: 14, mono: true, anchor: 'middle', fill: C.text });
  const steps: Step[] = [
    { t: 'The kernel is a small window of weights', run() { showEl(win); showEl(kg); sc.pop(win); } },
  ];
  for (let i = 0; i < m; i++) {
    steps.push({
      t: `Slide to ${i}. Multiply each pair, then add: y[${i}] = ${fmtN(y[i])}`,
      run() {
        place(win, X0 + i * dx, 0); place_k(i);
        const terms = convTerms(values, kernel, i);
        const f = terms.map((v) => fmtN(v)).join(' + ').replace(/\+ -/g, '- ');
        formula.textContent = (f.length > 36 ? terms.map(fmtN).join(' ').slice(0, 34) + '…' : f) + ' = ' + fmtN(y[i]);
        sc.flash(formula, C.orange, C.text);
        reveal(sy[i], 350);
      },
    });
  }
  return steps;
};

function smooth(pts: number[][]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2; d += ` C${mx} ${y0},${mx} ${y1},${x1} ${y1}`; }
  return d;
}
function stepPath(pts: number[][], xEnd: number): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) d += ` L${pts[i][0]} ${pts[i - 1][1]} L${pts[i][0]} ${pts[i][1]}`;
  return d + ` L${xEnd} ${pts[pts.length - 1][1]}`;
}
