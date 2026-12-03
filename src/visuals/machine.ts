import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

export function machine(x: Ctx, p: Record<string, any>): Step[] {
  const name = str(p.name, 'f'), inputs = arr(p.inputs).map((v) => str(v)).slice(0, 4), out = str(p.output, '?');
  x.frame(11, 6.6, 0, 0.8, 3);
  x.view(-0.2, 0.15);
  const M = new THREE.Group(); x.add(M);
  const body = x.box(3.6, 2.4, 2, '#312e81', 1, M); x.edges(body, COL.purple, 0.9);
  const funnel = x.mesh(new THREE.CylinderGeometry(1.5, 0.45, 1.2, 12, 1, true), COL.cyan, 0.7, M); (funnel.material as THREE.Material).side = THREE.DoubleSide; funnel.position.y = 1.8;
  const chute = x.box(1.8, 0.35, 1.1, COL.grey, 1, M); chute.position.set(2.6, -0.8, 0);
  const tag = x.label(`${name}( )`, { size: 0.5, mono: true, bg: '#111827', border: COL.purple, color: COL.purple }, M); tag.position.set(0, 0.8, 1.1);
  const gears = [-0.9, 0.9].map((gx, i) => {
    const g = new THREE.Group(); g.position.set(gx, -0.2, 1.05); M.add(g);
    x.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.18, 12), COL.orange, 1, g).rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) { const t = x.box(0.2, 0.3, 0.18, COL.orange, 1, g); const a = (k / 8) * Math.PI * 2; t.position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0); t.rotation.z = a; }
    g.rotation.z = i * 0.4; return g;
  });
  x.hide(M);
  let speed = 0; x.onFrame((dt) => { gears[0].rotation.z += speed * dt; gears[1].rotation.z -= speed * dt; });
  const toks = inputs.map((v, i) => { const t = x.label(v, { size: 0.45, mono: true, bg: '#0e7490', color: '#fff', pad: 16 }); t.position.set(-4.3 - i * 0.2, 2.2 + i * 0.1, 0.8); x.hide(t); return t; });
  const res = x.label(out, { size: 0.55, mono: true, bg: '#047857', color: '#fff', pad: 18 }); res.position.set(2.0, -0.8, 0.2); x.hide(res);
  const inLab = x.label('input', { size: 0.3, color: COL.cyan }); inLab.position.set(-4.3, 3.1, 0.8); x.hide(inLab);
  const outLab = x.label('output (return)', { size: 0.3, color: COL.green }); outLab.position.set(3.5, 0.2, 0.8); x.hide(outLab);
  return [
    { t: `A function is a machine. This one is called ${name}.`, async run() { await x.pop(M, 0.7); } },
    {
      t: `Put inputs in: ${inputs.length ? inputs.join(', ') : '(nothing)'}`,
      async run() {
        x.fade(inLab);
        await Promise.all(toks.map(async (t, i) => {
          x.alpha(t, 1);
          await x.move(t, new THREE.Vector3(-0.4 + i * 0.3, 2.4, 0.8), 0.7, 0.8, i * 0.35);
          await x.move(t, new THREE.Vector3(0, 1.0, 0.9), 0.4);
          await x.fade(t, 0, 0.2);
        }));
      },
    },
    { t: 'Gears turn. The machine does its work.', async run() { speed = 6; await x.wait(1.4); speed = 1.2; } },
    {
      t: `Output comes out: ${out}`,
      async run() {
        speed = 0.5; x.fade(outLab);
        x.alpha(res, 0); res.position.set(0.8, -0.6, 0.9);
        await Promise.all([x.fade(res, 1, 0.3), x.move(res, new THREE.Vector3(2.9, -0.35, 0.9), 0.9, 0.4)]);
        x.pulse(res, 0.25, 0.6);
      },
    },
  ];
}
