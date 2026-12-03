import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

const colorOf = (t: string, v: unknown): { c: string; n: string } => {
  const s = t.toLowerCase();
  if (/^(int|i\d+|u\d+|usize|isize|long)$/.test(s)) return { c: COL.blue, n: t };
  if (/str|char/.test(s)) return { c: COL.green, n: t };
  if (/float|f32|f64|double/.test(s)) return { c: COL.orange, n: t };
  if (/bool/.test(s)) return { c: COL.purple, n: t };
  if (/complex/.test(s)) return { c: COL.pink, n: t };
  if (!s) {
    if (typeof v === 'boolean') return { c: COL.purple, n: 'bool' };
    if (typeof v === 'string') return { c: COL.green, n: 'str' };
    if (typeof v === 'number') return Number.isInteger(v) ? { c: COL.blue, n: 'int' } : { c: COL.orange, n: 'float' };
  }
  return { c: COL.cyan, n: t };
};

export function jars(x: Ctx, p: Record<string, any>): Step[] {
  const vars = arr(p.vars).slice(0, 6).map((v) => ({ name: str(v?.name, '?'), value: str(v?.value), ...colorOf(str(v?.type), v?.value) }));
  if (!vars.length) vars.push({ name: 'x', value: '5', ...colorOf('int', 5) });
  const gap = 2.3, n = vars.length;
  x.frame(Math.max(4, n * gap), 4.6, 0, 0.3, 2);
  x.view(0, 0.12);
  const parts = vars.map((v, i) => {
    const g = new THREE.Group(); g.position.set((i - (n - 1) / 2) * gap, 0, 0); x.add(g);
    const glass = x.mesh(new THREE.CylinderGeometry(0.85, 0.75, 2.2, 16, 1, true), v.c, 0.22, g);
    (glass.material as THREE.Material).side = THREE.DoubleSide;
    glass.position.y = 0.1;
    const base = x.mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 16), v.c, 0.5, g); base.position.y = -1.0;
    const rim = x.mesh(new THREE.TorusGeometry(0.85, 0.045, 6, 20), COL.text, 0.8, g); rim.rotation.x = Math.PI / 2; rim.position.y = 1.2;
    const lid = x.mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 16), COL.grey, 1, g); lid.position.y = 1.32;
    const liquid = x.mesh(new THREE.CylinderGeometry(0.72, 0.72, 1, 16), v.c, 0.55, g); liquid.position.y = -0.95; liquid.scale.y = 0.001;
    const sticker = x.label(v.name, { size: 0.36, bg: '#111827', border: v.c, mono: true, pad: 16 }, g); sticker.position.set(0, -1.55, 0.2);
    const val = x.label(v.value, { size: 0.42, mono: true, color: '#fff' }, g); val.position.set(0, 0.35, 0);
    const ty = x.label(v.n, { size: 0.26, color: v.c }, g); ty.position.set(0, -2.0, 0);
    x.hide(g, val, sticker, ty);
    return { g, liquid, sticker, val, ty };
  });
  const steps: Step[] = vars.map((v, i) => ({
    t: `${v.name} = ${v.value}${v.n ? `   (type: ${v.n})` : ''}`,
    async run() {
      const q = parts[i];
      q.g.position.y = 3; x.alpha(q.g, 0);
      const ty = (i - (n - 1) / 2) * gap;
      await Promise.all([x.fade(q.g, 1, 0.4), x.move(q.g, new THREE.Vector3(ty, 0, 0), 0.6)]);
      q.sticker.position.y = -0.4; q.sticker.scale.multiplyScalar(2);
      await Promise.all([x.fade(q.sticker, 1, 0.3), x.move(q.sticker, new THREE.Vector3(0, -1.55, 0.2), 0.4), tweenScale(x, q.sticker, 0.5)]);
      q.val.position.y = 2.4; x.alpha(q.val, 1);
      await x.move(q.val, new THREE.Vector3(0, 0.35, 0), 0.6);
      await Promise.all([x.tween(0.5, (k) => { q.liquid.scale.y = 0.001 + 0.9 * k; q.liquid.position.y = -0.95 + 0.45 * k; }), x.fade(q.ty, 1, 0.4)]);
    },
  }));
  steps.push({
    t: 'Jar colour = type. int blue, str green, float orange, bool purple.',
    run() { parts.forEach((q) => x.pulse(q.g, 0.1, 0.6)); },
  });
  return steps;
}

// shrink a label that was enlarged by 2x back to normal
function tweenScale(x: Ctx, o: THREE.Object3D, d: number) {
  const s1 = o.scale.clone(), s0 = s1.clone().multiplyScalar(0.5);
  return x.tween(d, (k) => o.scale.lerpVectors(s1, s0, k));
}
