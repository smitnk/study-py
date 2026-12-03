import * as THREE from 'three';
import { COL, Ctx, Step, arr, num } from './core';

export function neuron(x: Ctx, p: Record<string, any>): Step[] {
  let layers = arr(p.layers).map((v) => Math.max(1, Math.min(6, Math.round(num(v, 1))))).slice(0, 6);
  if (layers.length < 2) layers = [3, 4, 2];
  const gx = 2.6, gy = 1.25, L = layers.length;
  x.frame((L - 1) * gx + 2, Math.max(...layers) * gy + 1.6, 0, 0, 2.5);
  x.view(0, 0.05);
  const pos = layers.map((c, l) => Array.from({ length: c }, (_, i) => new THREE.Vector3((l - (L - 1) / 2) * gx, ((c - 1) / 2 - i) * gy, 0)));
  const nodes = pos.map((col) => col.map((v) => { const m = x.mesh(new THREE.SphereGeometry(0.38, 12, 8), COL.purple, 1); m.position.copy(v); x.hide(m); return m; }));
  const names = layers.map((_, l) => (l === 0 ? 'input' : l === L - 1 ? 'output' : 'hidden'));
  const tl = names.map((s, l) => { const t = x.label(s, { size: 0.3, color: COL.cyan }); t.position.set(pos[l][0].x, Math.max(...layers) * gy / 2 + 0.55, 0); x.hide(t); return t; });
  // one LineSegments per layer pair with random "weight" brightness
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const links = Array.from({ length: L - 1 }, (_, l) => {
    const pts: number[] = [], cols: number[] = [];
    for (const a of pos[l]) for (const b of pos[l + 1]) { pts.push(a.x, a.y, 0, b.x, b.y, 0); const w = 0.25 + 0.75 * rnd(), c = new THREE.Color(rnd() > 0.5 ? COL.cyan : COL.orange).multiplyScalar(w); cols.push(c.r, c.g, c.b, c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const s = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7 })); x.add(s); x.hide(s); return s;
  });
  const lit = (m: THREE.Mesh) => { x.tint(m, COL.green, 0.15).then(() => x.tint(m, COL.purple, 0.8)); x.pulse(m, 0.35, 0.45); };
  return [
    { t: 'Each circle is a neuron. Neurons are grouped in layers.', async run() { for (let l = 0; l < L; l++) { x.fade(tl[l]); await Promise.all(nodes[l].map((m, i) => x.pop(m, 0.35, i * 0.06))); } } },
    { t: 'Lines are weights. A bright line = a strong weight.', run() { links.forEach((s, i) => x.fade(s, 1, 0.5, i * 0.25)); } },
    {
      t: 'A signal goes in, moves layer by layer, and an answer comes out.',
      async run() {
        nodes[0].forEach(lit);
        for (let l = 0; l < L - 1; l++) {
          await Promise.all(pos[l].flatMap((a, i) => pos[l + 1].map(async (b, j) => {
            if ((i + j) % 2) return;
            const d = x.ball(COL.orange, 0.1); d.position.copy(a);
            await x.tween(0.8, (k) => d.position.lerpVectors(a, b, k));
            x.disposeObj(d); d.parent?.remove(d);
          })));
          nodes[l + 1].forEach(lit);
        }
      },
    },
  ];
}
