import * as THREE from 'three';
import { COL, Ctx, Step, str } from './core';

export function ownership(x: Ctx, p: Record<string, any>): Step[] {
  const A = str(p.from, 'a'), B = str(p.to, 'b'), V = str(p.value, '5');
  x.frame(9, 4.8, 0, 0.5, 2.5);
  x.view(0, 0.2);
  const pad = (px: number, c: string) => { const m = x.mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.3, 20), c, 1); m.position.set(px, -0.9, 0); return m; };
  const padA = pad(-3, COL.cyan), padB = pad(3, COL.purple);
  const nameA = x.label(A, { size: 0.5, mono: true, bg: '#111827', border: COL.cyan, color: COL.cyan }); nameA.position.set(-3, -1.8, 0.5);
  const nameB = x.label(B, { size: 0.5, mono: true, bg: '#111827', border: COL.purple, color: COL.purple }); nameB.position.set(3, -1.8, 0.5);
  const moved = x.label('moved', { size: 0.34, color: COL.red, bg: '#1f1215' }); moved.position.set(-3, -2.4, 0.5);
  const val = new THREE.Group(); val.position.set(-3, 0.1, 0); x.add(val);
  const bx = x.box(1.5, 1.5, 1.5, COL.orange, 0.95, val); x.edges(bx, '#fff', 0.6);
  const vl = x.label(V, { size: 0.45, mono: true, color: '#fff' }, val); vl.position.z = 0.85;
  const owner = x.label('owner', { size: 0.28, color: COL.green }); owner.position.set(-3, 1.3, 0.2);
  const owner2 = x.label('owner', { size: 0.28, color: COL.green }); owner2.position.set(3, 1.3, 0.2);
  const x1 = x.cross(COL.red, 1.4); x1.position.set(-3, 0.2, 1.2);
  const err = x.label('A no longer owns it!', { size: 0.36, color: COL.red, bg: '#1f1215', border: COL.red }); err.position.set(-3, 1.5, 0.8);
  x.hide(padA, padB, nameA, nameB, moved, val, owner, owner2, x1, err);
  return [
    { t: `${A} owns the value ${V}. One owner only.`, async run() { await Promise.all([x.fade(padA), x.fade(nameA)]); x.pop(val, 0.5); await x.fade(owner, 1, 0.4, 0.3); } },
    { t: `${B} is a new owner. It has nothing yet.`, async run() { await Promise.all([x.fade(padB), x.fade(nameB)]); await x.fade(owner2, 1, 0.3); x.fade(owner, 0, 0.3); } },
    {
      t: `Move! ${A} gives the value to ${B}.`,
      async run() {
        await Promise.all([x.move(val, new THREE.Vector3(3, 0.1, 0), 1.2, 2.2), x.tween(1.2, (k) => (val.rotation.y = k * Math.PI * 2))]);
        x.fade(owner2, 0, 0.2);
        const m = padA.material as THREE.MeshLambertMaterial; x.tint(padA, COL.grey, 0.5); x.fade(nameA, 0.35, 0.5); void m;
        await x.fade(moved, 1, 0.5);
      },
    },
    { t: `Using ${A} now is an error. ${A} was moved.`, async run() { x.alpha(x1, 1); x.pop(x1, 0.4); await x.fade(err, 1, 0.4); } },
  ];
}
