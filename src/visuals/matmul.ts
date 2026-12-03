import * as THREE from 'three';
import { COL, Ctx, Step, arr, fmt, num } from './core';

const mat = (v: unknown, d: number[][]): number[][] => {
  const r = arr(v).filter((q) => Array.isArray(q) && q.length).slice(0, 4).map((q: any[]) => q.slice(0, 4).map((e) => num(e, 0)));
  if (!r.length) return d;
  const w = Math.min(...r.map((q) => q.length));
  return r.map((q) => q.slice(0, w));
};

export function matmul(x: Ctx, p: Record<string, any>): Step[] {
  let A = mat(p.a, [[1, 2], [3, 4]]), B = mat(p.b, [[5, 6], [7, 8]]);
  const k = Math.min(A[0].length, B.length); A = A.map((r) => r.slice(0, k)); B = B.slice(0, k);
  const m = A.length, n = B[0].length, S = 1.05, GAP = 1.5;
  // columns: [A: k cols] gap [B/C: n cols]; rows: [B: k rows] gap [A/C: m rows]
  const wTot = k * S + GAP + n * S, hTot = k * S + GAP + m * S + 1.2;
  x.frame(wTot + 1, hTot + 1, 0, 0.4, 2.5);
  x.view(0, 0.05);
  const ax0 = -wTot / 2, bx0 = ax0 + k * S + GAP, by0 = hTot / 2 - 0.6, ay0 = by0 - k * S - GAP;
  const cell = (v: string, px: number, py: number, col: string, op = 0.85) => {
    const g = new THREE.Group(); g.position.set(px, py, 0); x.add(g);
    const b = x.box(0.92, 0.92, 0.3, col, op, g); x.edges(b, '#fff', 0.3);
    const t = x.label(v, { size: 0.34, mono: true, color: '#fff', flat: true }, g); t.position.z = 0.17;
    return { g, b, t };
  };
  const ca = A.map((r, i) => r.map((v, j) => cell(fmt(v), ax0 + (j + 0.5) * S, ay0 - (i + 0.5) * S, '#4c1d95')));
  const cb = B.map((r, i) => r.map((v, j) => cell(fmt(v), bx0 + (j + 0.5) * S, by0 - (i + 0.5) * S, '#7c2d12')));
  const cc = A.map((_, i) => B[0].map((__, j) => cell('?', bx0 + (j + 0.5) * S, ay0 - (i + 0.5) * S, '#064e3b', 0.5)));
  const la = x.label(`A  (${m}×${k})`, { size: 0.36, mono: true, color: COL.purple }); la.position.set(ax0 + (k * S) / 2, ay0 + 0.45, 0);
  const lb = x.label(`B  (${k}×${n})`, { size: 0.36, mono: true, color: COL.orange }); lb.position.set(bx0 + (n * S) / 2, by0 + 0.45, 0);
  const lc = x.label(`C = A @ B  (${m}×${n})`, { size: 0.36, mono: true, color: COL.green }); lc.position.set(bx0 + (n * S) / 2, ay0 - m * S - 0.45, 0);
  const op = x.label('', { size: 0.4, mono: true, color: COL.text }); op.position.set(ax0 + (k * S) / 2, by0 - (k * S) / 2, 0.2);
  let opL = op;
  x.hide(...ca.flat().map((c) => c.g), ...cb.flat().map((c) => c.g), ...cc.flat().map((c) => c.g), la, lb, lc);
  const steps: Step[] = [
    { t: 'Two matrices: A (left) and B (top).', async run() { x.fade(la); x.fade(lb); await Promise.all([...ca.flat(), ...cb.flat()].map((c, i) => x.pop(c.g, 0.35, i * 0.04))); } },
    { t: `Result C will have ${m} rows and ${n} columns. Each cell = row × column.`, async run() { x.fade(lc); await Promise.all(cc.flat().map((c, i) => x.pop(c.g, 0.3, i * 0.04))); } },
  ];
  const reset = () => { ca.flat().forEach((c) => c.b.material instanceof THREE.MeshLambertMaterial && c.b.material.color.set('#4c1d95')); cb.flat().forEach((c) => c.b.material instanceof THREE.MeshLambertMaterial && c.b.material.color.set('#7c2d12')); };
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
    const terms = A[i].map((a, t) => `${fmt(a)}×${fmt(B[t][j])}`), val = A[i].reduce((s, a, t) => s + a * B[t][j], 0);
    steps.push({
      t: `C[${i}][${j}] = ${terms.join(' + ')} = ${fmt(val)}`,
      async run() {
        reset();
        ca[i].forEach((c) => (c.b.material as THREE.MeshLambertMaterial).color.set(COL.cyan));
        cb.forEach((r) => (r[j].b.material as THREE.MeshLambertMaterial).color.set(COL.orange));
        ca[i].forEach((c) => x.pulse(c.g, 0.15, 0.5)); cb.forEach((r) => x.pulse(r[j].g, 0.15, 0.5));
        opL = x.relabel(opL, `${terms.join(' + ')}\n= ${fmt(val)}`, { size: 0.36, mono: true, color: COL.text, bg: '#111827', border: COL.green });
        x.alpha(opL, 0); x.fade(opL, 1, 0.3);
        await x.wait(0.7);
        const c = cc[i][j];
        c.t = x.relabel(c.t, fmt(val), { size: 0.34, mono: true, color: '#fff', flat: true }); c.t.position.z = 0.17;
        const mm = c.b.material as THREE.MeshLambertMaterial; mm.userData.b = 0.95; mm.color.set(COL.green); x.alpha(c.g, 1); x.pulse(c.g, 0.25, 0.5);
      },
    });
  }
  return steps;
}
