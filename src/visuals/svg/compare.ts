import { C, W, codePanel, type SBuilder } from './kit';
import { normCompare } from './norm';

/** Two code panels (e.g. Python vs Rust) highlighted in sync. A note starting with "!" is a collision alert (orange). */
export const compare: SBuilder = (sc, p) => {
  const { left, right, steps } = normCompare(p);
  const rows = Math.max(2, Math.min(5, Math.max(left.lines.length, right.lines.length)));
  const rr = rows > 4 ? 4 : rows;
  const pl = codePanel(sc.g, 4, 4, W - 8, rr, left.lines, { title: left.title, color: C.purple });
  const pr = codePanel(sc.g, 4, 4 + 22 + rr * 21 + 4 + 8, W - 8, rr, right.lines, { title: right.title, color: C.cyan });
  return steps.map((s) => ({
    t: (s.warn ? '⚠ ' : '') + (s.note || 'Look at the matching lines'),
    run() { pl.setLine(s.l, s.warn ? C.orange : C.purple); pr.setLine(s.r, s.warn ? C.orange : C.cyan); },
  }));
};
