import * as THREE from 'three';
import { COL, Ctx, Step, arr, fmt, num } from './core';

export function tensor(x: Ctx, p: Record<string, any>): Step[] {
  let shape = arr(p.shape).map((v) => Math.max(1, Math.round(num(v, 1)))).slice(0, 3);
  if (!shape.length) shape = [1];
  const real = shape.slice(), nd = shape.length, cap = nd === 3 ? 5 : 6;
  const sh = shape.map((s) => Math.min(s, cap));
  const trunc = shape.map((s) => s > cap);
  const vals = arr(p.values).map((v) => num(v, 0));
  // dims -> axes: 1D: d0=x ; 2D: d0=y(down) d1=x ; 3D: d0=z(depth) d1=y(down) d2=x
  const dx = nd === 1 ? sh[0] : sh[nd - 1], dy = nd >= 2 ? sh[nd - 2] : 1, dz = nd === 3 ? sh[0] : 1;
  const S = 1.15;
  const strides = real.map((_, i) => real.slice(i + 1).reduce((a, b) => a * b, 1));
  x.frame(Math.max(dx * S + 3, 7), Math.max(dy * S + 3.4, 5), 0, 0, 3 + dz);
  x.view(nd === 3 ? -0.45 : -0.15, nd === 3 ? 0.35 : 0.12);
  const ox = -((dx - 1) * S) / 2, oy = ((dy - 1) * S) / 2, oz = ((dz - 1) * S) / 2;
  const cells: THREE.Group[] = [], faces: THREE.Object3D[] = [];
  for (let a = 0; a < dz; a++) for (let b = 0; b < dy; b++) for (let c = 0; c < dx; c++) {
    const idx = nd === 1 ? [c] : nd === 2 ? [b, c] : [a, b, c];
    const flat = idx.reduce((s, v, i) => s + v * strides[i], 0);
    const v = vals.length ? (vals[flat] ?? 0) : flat + 1;
    const g = new THREE.Group(); g.position.set(ox + c * S, oy - b * S, -oz + a * S); x.add(g);
    const col = new THREE.Color().setHSL(0.72 - 0.12 * (nd === 3 ? a / Math.max(1, dz - 1) : 0), 0.7, 0.5).getStyle();
    const cube = x.box(0.95, 0.95, 0.95, col, 0.92, g); x.edges(cube, '#fff', 0.35);
    const f = x.label(fmt(v), { size: 0.34, mono: true, color: '#fff', flat: true }, g); f.position.z = 0.48; x.hide(f); faces.push(f);
    x.hide(g); cells.push(g);
  }
  const ex = ox + (dx * S) / 2 + 0.2, ey = oy - (dy * S) / 2 - 0.1;
  if (trunc[nd - 1]) { const d = x.label('…', { size: 0.6 }); d.position.set(ex + 0.3, nd === 1 ? 0 : oy, 0); }
  if (nd >= 2 && trunc[nd - 2]) { const d = x.label('…', { size: 0.6 }); d.position.set(0, ey - 0.3, 0); }
  const axes: THREE.Object3D[] = [];
  const ax = (a: THREE.Vector3, b: THREE.Vector3, name: string, n: number, c: string, lp: THREE.Vector3) => {
    const g = new THREE.Group(); x.add(g); x.arrow([a, b], c, 0.04, g);
    const l = x.label(`${name} (${n})`, { size: 0.32, mono: true, color: c }, g); l.position.copy(lp); x.hide(g); axes.push(g);
  };
  const top = oy + S * 0.75, lx = ox - S * 0.75;
  if (nd === 1) ax(new THREE.Vector3(ox - 0.5, top + 0.2, oz), new THREE.Vector3(ox + (dx - 1) * S + 0.5, top + 0.2, oz), 'dim0', real[0], COL.cyan, new THREE.Vector3(0, top + 0.7, 0));
  if (nd === 2) {
    ax(new THREE.Vector3(lx - 0.2, oy + 0.4, 0), new THREE.Vector3(lx - 0.2, oy - (dy - 1) * S - 0.4, 0), 'dim0', real[0], COL.cyan, new THREE.Vector3(lx - 1.2, oy - ((dy - 1) * S) / 2, 0));
    ax(new THREE.Vector3(ox - 0.4, top + 0.2, 0), new THREE.Vector3(ox + (dx - 1) * S + 0.4, top + 0.2, 0), 'dim1', real[1], COL.orange, new THREE.Vector3(0, top + 0.7, 0));
  }
  if (nd === 3) {
    ax(new THREE.Vector3(lx - 0.2, oy + 0.4, oz), new THREE.Vector3(lx - 0.2, oy - (dy - 1) * S - 0.4, oz), 'dim1', real[1], COL.orange, new THREE.Vector3(lx - 1.2, oy - ((dy - 1) * S) / 2, oz));
    ax(new THREE.Vector3(ox - 0.4, top + 0.2, oz), new THREE.Vector3(ox + (dx - 1) * S + 0.4, top + 0.2, oz), 'dim2', real[2], COL.green, new THREE.Vector3(0, top + 0.7, oz));
    ax(new THREE.Vector3(ox - 0.9, oy - (dy - 1) * S - 0.7, oz), new THREE.Vector3(ox - 0.9, oy - (dy - 1) * S - 0.7, -oz - 0.2), 'dim0', real[0], COL.cyan, new THREE.Vector3(ox - 1.9, oy - (dy - 1) * S - 0.7, 0));
  }
  const total = real.reduce((a, b) => a * b, 1);
  const shapeL = x.label(`shape = (${real.join(', ')}${nd === 1 ? ',' : ''})`, { size: 0.42, mono: true, bg: '#111827', border: COL.purple, color: COL.purple }); shapeL.position.set(0, -((dy - 1) * S) / 2 - S - 1.1, 0); x.hide(shapeL);
  return [
    { t: `A tensor is a grid of numbers. This one has ${total} number${total === 1 ? '' : 's'}.`, async run() { await Promise.all(cells.map((g, i) => x.pop(g, 0.35, Math.min(i * 0.04, 1.2)))); } },
    { t: 'Each cube holds one value.', run() { faces.forEach((f, i) => x.fade(f, 1, 0.3, Math.min(i * 0.02, 0.8))); } },
    { t: `Shape = size of each dimension: (${real.join(', ')})`, async run() { axes.forEach((a, i) => x.fade(a, 1, 0.4, i * 0.25)); x.fade(shapeL, 1, 0.5, 0.2); } },
  ];
}
