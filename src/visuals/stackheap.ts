import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

export function stackheap(x: Ctx, p: Record<string, any>): Step[] {
  const stack = arr(p.stack).slice(0, 6).map((s) => ({ name: str(s?.name, '?'), value: str(s?.value), points: s?.points == null ? '' : str(s.points) }));
  const heap = arr(p.heap).slice(0, 6).map((h) => ({ id: str(h?.id, '?'), value: str(h?.value) }));
  if (!stack.length && !heap.length) stack.push({ name: 'x', value: '5', points: '' });
  const rows = Math.max(stack.length, heap.length, 2), gap = 1.3;
  x.frame(9, rows * gap + 1.8, 0, 0, 2.5);
  x.view(0, 0.08);
  const SX = -2.8, HX = 2.8, top = ((rows - 1) * gap) / 2;
  const t1 = x.label('STACK (fast, small)', { size: 0.36, color: COL.cyan }); t1.position.set(SX, top + 1.2, 0); x.hide(t1);
  const t2 = x.label('HEAP (big, flexible)', { size: 0.36, color: COL.orange }); t2.position.set(HX, top + 1.2, 0); x.hide(t2);
  const sy = (i: number) => -top + i * gap; // stack grows upward from the bottom
  const fr = stack.map((s, i) => {
    const g = new THREE.Group(); g.position.set(SX, sy(i), 0); x.add(g);
    const b = x.box(3.2, 1.0, 0.5, '#0e7490', 0.95, g); x.edges(b, COL.cyan, 0.8);
    const l = x.label(`${s.name} = ${s.points ? '•' : s.value}`, { size: 0.36, mono: true, color: '#fff' }, g); l.position.z = 0.3;
    x.hide(g); return g;
  });
  const hp = heap.map((h, i) => {
    const g = new THREE.Group(); g.position.set(HX, top - i * gap, 0); x.add(g);
    const b = x.box(3.2, 1.0, 0.5, '#9a3412', 0.95, g); x.edges(b, COL.orange, 0.8);
    const l = x.label(h.value, { size: 0.36, mono: true, color: '#fff' }, g); l.position.z = 0.3;
    const id = x.label(h.id, { size: 0.24, mono: true, color: COL.orange }, g); id.position.set(-1.3, 0.62, 0.1);
    x.hide(g); return g;
  });
  const arrows: THREE.Object3D[] = [];
  stack.forEach((s, i) => {
    const j = heap.findIndex((h) => h.id === s.points);
    if (!s.points || j < 0) return;
    const a = new THREE.Vector3(SX + 1.7, sy(i), 0.1), b = new THREE.Vector3(HX - 1.7, top - j * gap, 0.1), mx = (a.x + b.x) / 2;
    const g = x.arrow([a, new THREE.Vector3(mx, a.y, 0.1), new THREE.Vector3(mx, b.y, 0.1), b], COL.green, 0.045);
    x.hide(g); arrows.push(g);
  });
  return [
    { t: 'Stack: small notes kept on top of each other. Fast.', async run() { x.fade(t1); await Promise.all(fr.map((g, i) => x.pop(g, 0.4, i * 0.15))); } },
    { t: 'Heap: a big storage room for data that can grow.', async run() { x.fade(t2); await Promise.all(hp.map((g, i) => x.pop(g, 0.4, i * 0.15))); } },
    { t: arrows.length ? 'A pointer (arrow) on the stack tells where the data lives on the heap.' : 'Values live right on the stack. No pointers here.', run() { arrows.forEach((a, i) => x.fade(a, 1, 0.5, i * 0.3)); } },
  ];
}
