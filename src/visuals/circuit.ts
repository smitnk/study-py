import * as THREE from 'three';
import { COL, Ctx, Step, str } from './core';

export function circuit(x: Ctx, p: Record<string, any>): Step[] {
  const label = str(p.label);
  const W = 3.4, H = 1.8; // loop corners ±W, ±H
  x.frame(2 * W + 2.5, 2 * H + 3.4, 0, 0.1, 2.5);
  x.view(0, 0.05);
  const wire = (a: [number, number], b: [number, number]) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], m = x.box(Math.abs(dx) || 0.08, Math.abs(dy) || 0.08, 0.08, COL.orange, 1);
    m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); x.hide(m); return m;
  };
  // wires leave gaps for battery (left, centre) and resistor (top, centre)
  const wires = [wire([-W, -H], [W, -H]), wire([W, -H], [W, H]), wire([W, H], [1.2, H]), wire([-1.2, H], [-W, H]), wire([-W, H], [-W, 0.5]), wire([-W, -0.5], [-W, -H])];
  const bat = new THREE.Group(); x.add(bat); bat.position.set(-W, 0, 0);
  const plus = x.box(1.2, 0.1, 0.3, COL.red, 1, bat); plus.position.y = 0.3;
  const minus = x.box(0.6, 0.18, 0.3, COL.cyan, 1, bat); minus.position.y = -0.25;
  const bl = x.label('Battery (V)', { size: 0.34, color: COL.red }, bat); bl.position.set(-1.35, 0, 0);
  const p1 = x.label('+', { size: 0.42, color: COL.red }, bat); p1.position.set(0.9, 0.45, 0);
  const p2 = x.label('−', { size: 0.5, color: COL.cyan }, bat); p2.position.set(0.9, -0.4, 0);
  const res = new THREE.Group(); x.add(res); res.position.set(0, H, 0);
  const rb = x.box(2.2, 0.55, 0.4, '#b45309', 1, res); x.edges(rb, '#fff', 0.5);
  [-0.6, -0.1, 0.4].forEach((bx, i) => { const s = x.box(0.14, 0.58, 0.42, ['#ef4444', '#8b5cf6', '#facc15'][i], 1, res); s.position.x = bx; });
  const rl = x.label('Resistor (R)', { size: 0.34, color: COL.orange }, res); rl.position.set(0, 0.7, 0);
  x.hide(bat, res);
  // electrons travel from "-" (bottom-left) along bottom to the right, up, along the top to the left, down into "+"
  const route = [new THREE.Vector3(-W, -0.3, 0), new THREE.Vector3(-W, -H, 0), new THREE.Vector3(W, -H, 0), new THREE.Vector3(W, H, 0), new THREE.Vector3(-W, H, 0), new THREE.Vector3(-W, 0.3, 0)];
  const seg = route.slice(1).map((v, i) => route[i].distanceTo(v)), tot = seg.reduce((a, b) => a + b, 0);
  const at = (s: number) => { let d = ((s % 1) + 1) % 1 * tot, i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } return route[i].clone().lerp(route[i + 1], d / seg[i]); };
  const el = Array.from({ length: 16 }, () => { const e = x.mesh(new THREE.SphereGeometry(0.11, 8, 6), COL.cyan, 1); x.hide(e); return e; });
  let flowing = 0, off = 0;
  x.onFrame((dt) => { flowing += (flowTarget - flowing) * Math.min(1, dt * 3); off += dt * 0.12 * flowing; el.forEach((e, i) => e.position.copy(at(i / el.length + off))); });
  let flowTarget = 0;
  const I = x.arrow([new THREE.Vector3(-1.0, H + 1.2, 0), new THREE.Vector3(1.4, H + 1.2, 0)], COL.green, 0.05);
  const Il = x.label('I  (current →)', { size: 0.34, color: COL.green }); Il.position.set(0.2, H + 1.65, 0); x.hide(I, Il);
  const tag = x.label(label || 'Electrons flow like data', { size: 0.4, bg: '#111827', border: COL.purple, color: '#fff' }); tag.position.set(0, 0, 0.1); x.hide(tag);
  return [
    { t: 'A battery pushes. Wires carry.', async run() { await x.fade(bat, 1, 0.5); await Promise.all(wires.map((w, i) => x.fade(w, 1, 0.3, i * 0.12))); } },
    { t: 'The resistor limits the flow. V = I × R', async run() { await x.pop(res, 0.5); } },
    { t: 'Electrons move from − to +. Current I is drawn the other way.', async run() { el.forEach((e) => x.fade(e, 1, 0.5)); flowTarget = 1; x.fade(I, 1, 0.5); await x.fade(Il, 1, 0.5); } },
    { t: label || 'Think of it like this circuit.', async run() { await x.fade(tag, 1, 0.5); x.pulse(tag, 0.1, 0.6); } },
  ];
}
