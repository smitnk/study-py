import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

function eye(x: Ctx, parent: THREE.Object3D) {
  const g = new THREE.Group();
  const w = x.mesh(new THREE.SphereGeometry(0.3, 12, 8), '#ffffff', 1, g); w.scale.set(1.5, 0.85, 0.5);
  const i = x.mesh(new THREE.SphereGeometry(0.15, 10, 8), '#111827', 1, g); i.position.z = 0.1;
  parent.add(g); return g;
}

export function borrow(x: Ctx, p: Record<string, any>): Step[] {
  const owner = str(p.owner, 'a'), V = str(p.value, '5');
  const bs = arr(p.borrows).slice(0, 4).map((b) => ({ name: str(b?.name, 'r'), mut: !!b?.mut }));
  const gap = 1.6, n = Math.max(bs.length, 1);
  x.frame(10, Math.max(4.5, n * gap + 1), 0.6, 0, 2.5);
  x.view(0, 0.1);
  const OX = -3.4, BX = 3.4, by = (i: number) => ((n - 1) / 2 - i) * gap;
  const og = new THREE.Group(); og.position.set(OX, 0, 0); x.add(og);
  const pad = x.mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.3, 20), COL.cyan, 1, og); pad.position.y = -1;
  const box = x.box(1.5, 1.5, 1.5, COL.orange, 0.95, og); x.edges(box, '#fff', 0.6); box.position.y = 0;
  const vl = x.label(V, { size: 0.45, mono: true, color: '#fff' }, og); vl.position.set(0, 0, 0.85);
  const on = x.label(`${owner} (owner)`, { size: 0.36, mono: true, bg: '#111827', border: COL.cyan, color: COL.cyan }, og); on.position.set(0, -1.7, 0.4);
  x.hide(og);
  const mutIdx = bs.findIndex((b) => b.mut);
  const items = bs.map((b, i) => {
    const g = new THREE.Group(); g.position.set(BX, by(i), 0); x.add(g);
    const nm = x.label(`${b.mut ? '&mut ' : '&'}${b.name}`, { size: 0.34, mono: true, bg: '#111827', border: b.mut ? COL.red : COL.cyan, color: b.mut ? COL.red : COL.cyan }, g); nm.position.set(0, -0.85, 0.2);
    const thing = new THREE.Group(); g.add(thing);
    let line: THREE.Object3D;
    if (b.mut && i === mutIdx) {
      const body = x.mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.1, 8), COL.red, 1, thing); body.rotation.z = Math.PI / 3;
      const tip = x.mesh(new THREE.ConeGeometry(0.1, 0.25, 8), '#fecaca', 1, thing); tip.rotation.z = Math.PI / 3 + Math.PI; tip.position.set(-0.52, -0.3, 0);
      const cap = x.label('write', { size: 0.26, color: COL.red }, thing); cap.position.set(0, 0.6, 0.2);
    } else if (!b.mut) {
      const glass = x.box(1.1, 1.1, 1.1, COL.cyan, 0.28, thing); x.edges(glass, COL.cyan, 0.9);
      const v = x.label(V, { size: 0.32, mono: true, color: COL.text }, thing); v.position.z = 0.6;
      const e = eye(x, thing); e.position.set(0.55, 0.6, 0.5);
    } else { const c = x.cross(COL.red, 0.7, thing); c.position.z = 0.3; const w = x.label('only one &mut', { size: 0.24, color: COL.red }, thing); w.position.set(0, 0.55, 0.2); }
    line = x.arrow([new THREE.Vector3(OX + 1.6, 0, 0.2), new THREE.Vector3(BX - 1.1, by(i), 0.2)], b.mut ? COL.red : COL.cyan, 0.025);
    x.hide(g, line); return { b, g, line };
  });
  const rules = x.label('many readers  OR  one writer', { size: 0.34, color: COL.green, bg: '#052e1c' }); rules.position.set(0.3, -(n * gap) / 2 - 0.7, 0); x.hide(rules);
  const shared = items.filter((q) => !q.b.mut), muts = items.filter((q) => q.b.mut);
  const steps: Step[] = [{ t: `${owner} owns the value ${V}.`, async run() { await x.pop(og, 0.6); } }];
  if (shared.length) steps.push({
    t: `& = read only. Many readers can look at the same time. Nobody can change it.`,
    async run() { await Promise.all(shared.map((q, i) => Promise.all([x.fade(q.line, 1, 0.4, i * 0.3), x.pop(q.g, 0.5, i * 0.3)]))); },
  });
  if (muts.length) steps.push({
    t: `&mut = write. Only ONE writer, and all readers must go away.`,
    async run() {
      shared.forEach((q) => { x.fade(q.g, 0.08, 0.6); x.fade(q.line, 0.05, 0.6); });
      await Promise.all(muts.map((q, i) => Promise.all([x.fade(q.line, 1, 0.4, i * 0.3), x.pop(q.g, 0.5, i * 0.3)])));
      await x.fade(rules, 1, 0.4);
    },
  });
  else if (shared.length) steps.push({ t: 'Reading is safe. The owner keeps ownership.', run() { x.fade(rules, 1); } });
  return steps;
}
