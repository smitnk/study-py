import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

export function dict(x: Ctx, p: Record<string, any>): Step[] {
  let pairs = arr(p.pairs).filter((q) => Array.isArray(q)).slice(0, 6).map((q) => [str(q[0]), str(q[1])]);
  if (!pairs.length) pairs = [['key', 'value']];
  const n = pairs.length, gap = 1.25;
  x.frame(8, Math.max(3.5, n * gap + 1), 0, 0, 3);
  x.view(-0.25, 0.18);
  const cab = x.box(5.2, n * gap + 0.3, 1.8, '#1e1b4b', 1); cab.position.set(0, 0, -0.3); x.edges(cab, COL.purple, 0.8);
  x.hide(cab);
  const dr = pairs.map(([k, v], i) => {
    const g = new THREE.Group(); g.position.set(0, ((n - 1) / 2 - i) * gap, 0.6); x.add(g);
    const front = x.box(4.7, 1, 0.4, COL.purple, 1, g); x.edges(front, '#fff', 0.5);
    const key = x.label(k, { size: 0.4, mono: true, bg: '#111827', border: COL.cyan, color: COL.cyan, pad: 14 }, g); key.position.z = 0.5;
    const tray = x.box(4.5, 0.12, 1.5, '#312e81', 1, g); tray.position.set(0, -0.35, -0.8);
    const val = x.label(v, { size: 0.45, mono: true, color: COL.green, bg: '#052e1c', border: COL.green }, g); val.position.set(0, 0.05, -0.7); x.hide(val);
    x.hide(g); return { g, val, tray };
  });
  let open = -1;
  const steps: Step[] = [
    { t: 'A dict is a cabinet. Each drawer has a key (name tag).', async run() { x.fade(cab); await Promise.all(dr.map((d, i) => x.pop(d.g, 0.4, i * 0.12))); } },
  ];
  pairs.forEach(([k, v], i) => steps.push({
    t: `d[${k}]  →  ${v}   (use the key, get the value)`,
    async run() {
      const d = dr[i];
      if (open >= 0) { const o = dr[open]; x.fade(o.val, 0, 0.2); x.move(o.g, new THREE.Vector3(0, o.g.position.y, 0.6), 0.4); }
      open = i;
      await x.move(d.g, new THREE.Vector3(0, d.g.position.y, 2.0), 0.5);
      x.alpha(d.val, 0); await x.fade(d.val, 1, 0.4); x.pulse(d.val, 0.2, 0.5);
    },
  }));
  return steps;
}
