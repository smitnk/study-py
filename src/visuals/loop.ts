import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

export function loop(x: Ctx, p: Record<string, any>): Step[] {
  let items = arr(p.items).map((v) => str(v));
  const more = items.length > 8; items = items.slice(0, 8);
  if (!items.length) items = ['1', '2', '3'];
  const vn = str(p.varName, 'i') || 'i', n = items.length, R = 2.4;
  x.frame(7.5, 6.2, 0, 0, 3);
  x.view(0, 0.1);
  const ang = (i: number) => Math.PI / 2 - (i / n) * Math.PI * 2; // start at top, clockwise
  const P = (i: number, r = R) => new THREE.Vector3(Math.cos(ang(i)) * r, Math.sin(ang(i)) * r, 0);
  const ring = x.mesh(new THREE.TorusGeometry(R, 0.06, 6, 48), COL.purple, 0.8); x.hide(ring);
  const st = items.map((v, i) => {
    const g = new THREE.Group(); g.position.copy(P(i)); x.add(g);
    const d = x.mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), COL.dark, 1, g); d.rotation.x = Math.PI / 2;
    const l = x.label(v, { size: 0.38, mono: true, color: COL.text }, g); const o = P(i, 1.0).normalize().multiplyScalar(0.7); l.position.set(o.x, o.y, 0.1);
    x.hide(g); return { g, d, l };
  });
  const dots = more ? x.label('…', { size: 0.6 }) : null; if (dots) { dots.position.set(0, R + 0.7, 0); x.hide(dots); }
  const cOpt = { size: 0.55, mono: true, bg: '#111827', border: COL.cyan, color: COL.cyan, pad: 20 };
  let counter = x.label(`${vn} = ?`, cOpt); x.hide(counter);
  const ball = x.ball(COL.orange, 0.26); ball.position.copy(P(0)); ball.position.z = 0.15; x.hide(ball);
  let cur = 0; // current angle index (float)
  const steps: Step[] = [{ t: 'A loop goes around a track. Each stop holds one item.', async run() { x.fade(ring); await Promise.all(st.map((s, i) => x.pop(s.g, 0.35, i * 0.1))); if (dots) x.fade(dots); await x.fade(counter, 1, 0.4); x.fade(ball); } }];
  items.forEach((v, i) => steps.push({
    t: `Lap ${i + 1}:  ${vn} = ${v}${i === n - 1 ? '   (last item)' : ''}`,
    async run() {
      const a0 = i === 0 ? 0 : cur, a1 = i;
      await x.tween(i === 0 ? 0.3 : 0.9, (k) => { const a = a0 + (a1 - a0) * k; cur = a; ball.position.set(Math.cos(Math.PI / 2 - (a / n) * Math.PI * 2) * R, Math.sin(Math.PI / 2 - (a / n) * Math.PI * 2) * R, 0.15); });
      x.tint(st[i].d, COL.green, 0.3); x.pulse(st[i].g, 0.4, 0.5);
      counter = x.relabel(counter, `${vn} = ${v}`, cOpt); x.pulse(counter, 0.15, 0.4);
    },
  }));
  steps.push({ t: 'No more items. The loop ends.', async run() { await x.tween(0.7, (k) => { const a = n * k + (n - 1) * (1 - k); ball.position.set(Math.cos(Math.PI / 2 - (a / n) * Math.PI * 2) * R, Math.sin(Math.PI / 2 - (a / n) * Math.PI * 2) * R, 0.15); }); x.fade(ball, 0, 0.4); } });
  return steps;
}
