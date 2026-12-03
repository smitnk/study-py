import * as THREE from 'three';
import { COL, Ctx, Step, arr, num, str } from './core';

export function boxes(x: Ctx, p: Record<string, any>): Step[] {
  let items = arr(p.items).map((v) => str(v));
  const more = items.length > 10; items = items.slice(0, 10);
  if (!items.length) items = ['a', 'b', 'c'];
  const n = items.length, gap = 1.35;
  const X = (i: number) => (i - (n - 1) / 2) * gap;
  x.frame(n * gap + 1, 4.6, 0, 0.2, 2);
  x.view(0, 0.1);
  const title = x.label(str(p.label), { size: 0.4, color: COL.cyan, mono: true });
  title.position.set(0, 2.1, 0);
  const cubes = items.map((v, i) => {
    const g = new THREE.Group(); g.position.set(X(i), 0, 0); x.add(g);
    const b = x.box(1.1, 1.1, 0.5, COL.purple, 0.9, g); x.edges(b);
    const t = x.label(v, { size: 0.4, mono: true, color: '#fff' }, g); t.position.z = 0.3;
    x.hide(g); return { g, b };
  });
  const pos = items.map((_, i) => { const l = x.label(String(i), { size: 0.34, mono: true, color: COL.green }); l.position.set(X(i), -1.1, 0); x.hide(l); return l; });
  const neg = items.map((_, i) => { const l = x.label(String(i - n), { size: 0.3, mono: true, color: COL.orange }); l.position.set(X(i), 1.1, 0); x.hide(l); return l; });
  const posT = x.label('index', { size: 0.26, color: COL.green }); posT.position.set(-(n * gap) / 2 - 0.1, -1.6, 0); x.hide(posT);
  const steps: Step[] = [
    { t: `A list has ${n} items. Each item sits in a box.`, async run() { await Promise.all(cubes.map((c, i) => x.pop(c.g, 0.4, i * 0.12))); if (more) title.userData.more = 1; } },
    { t: 'Index starts at 0. First box is 0, not 1.', run() { pos.forEach((l, i) => x.fade(l, 1, 0.3, i * 0.06)); x.fade(posT, 1, 0.3); } },
    { t: 'Negative index counts from the end. -1 is the last box.', run() { neg.forEach((l, i) => x.fade(l, 1, 0.3, (n - i) * 0.06)); } },
  ];
  const h = arr(p.highlight);
  if (h.length >= 2) {
    const norm = (v: number) => Math.max(0, Math.min(n, v < 0 ? v + n : v));
    const s = norm(Math.round(num(h[0]))), e = Math.max(s, norm(Math.round(num(h[1]))));
    const sx = s * gap - (n * gap) / 2, ex = e * gap - (n * gap) / 2; // boundaries between boxes
    const startBar = x.box(0.1, 1.9, 0.1, COL.green, 1); startBar.position.set(sx, 0, 0.1);
    const endBar = x.box(0.1, 1.9, 0.1, COL.red, 1); endBar.position.set(ex, 0, 0.1);
    const sL = x.label(`start = ${s}`, { size: 0.3, color: COL.green, mono: true }); sL.position.set(sx, -1.75, 0);
    const eL = x.label(`end = ${e}`, { size: 0.3, color: COL.red, mono: true }); eL.position.set(ex, 1.75, 0);
    const note = x.label('end is NOT included', { size: 0.3, color: COL.red, bg: '#1f1215', mono: false }); note.position.set(ex, 2.5, 0);
    x.hide(startBar, endBar, sL, eL, note);
    steps.push({ t: `[${s}:${e}]  start = ${s} is included.`, run() { x.fade(startBar); x.fade(sL); for (let i = 0; i < n; i++) if (i >= s && i < e) x.tint(cubes[i].b, COL.cyan); } });
    steps.push({ t: `end = ${e} is NOT included. Stop before box ${e}.`, run() { x.fade(endBar); x.fade(eL); x.fade(note, 1, 0.4, 0.2); } });
    const picked = items.slice(s, e);
    steps.push({
      t: `Result: ${picked.length ? '[' + picked.join(', ') + ']' : '[]  (empty)'}  — ${e - s} item(s).`,
      async run() {
        for (let i = s; i < e; i++) { x.pulse(cubes[i].g, 0.2, 0.5); }
        const copies: THREE.Object3D[] = [];
        picked.forEach((v, k) => {
          const c = x.box(1.1, 1.1, 0.5, COL.cyan, 0.9); x.edges(c);
          const t = x.label(v, { size: 0.4, mono: true, color: '#fff' }, c); t.position.z = 0.3;
          c.position.set(X(s + k), 0, 0); x.hide(c); copies.push(c);
          const from = c.position.clone(); const to = new THREE.Vector3((k - (picked.length - 1) / 2) * gap, -2.2, 0.6);
          x.fade(c, 1, 0.2); x.tween(0.8, (q) => c.position.lerpVectors(from, to, q), { delay: k * 0.1 });
        });
      },
    });
  }
  return steps;
}
