import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

interface N { id: string; label: string; value: string; grad: string; level: number; pos: THREE.Vector3; g?: THREE.Group; vl?: THREE.Object3D; gl?: THREE.Object3D }

export function graph(x: Ctx, p: Record<string, any>): Step[] {
  const nodes: N[] = arr(p.nodes).slice(0, 12).map((q, i) => ({ id: str(q?.id, 'n' + i), label: str(q?.label, str(q?.id)), value: q?.value == null ? '' : str(q.value), grad: q?.grad == null ? '' : str(q.grad), level: 0, pos: new THREE.Vector3() }));
  if (!nodes.length) nodes.push({ id: 'x', label: 'x', value: '1', grad: '1', level: 0, pos: new THREE.Vector3() });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = arr(p.edges).filter((e) => Array.isArray(e) && byId.has(str(e[0])) && byId.has(str(e[1]))).map((e: any[]) => ({ a: byId.get(str(e[0]))!, b: byId.get(str(e[1]))! }));
  for (let it = 0; it < nodes.length; it++) for (const e of edges) if (e.b.level < e.a.level + 1 && it < nodes.length) e.b.level = Math.min(e.a.level + 1, nodes.length);
  const maxL = Math.max(...nodes.map((n) => n.level)), cols = new Map<number, N[]>();
  nodes.forEach((n) => (cols.get(n.level) || cols.set(n.level, []).get(n.level)!).push(n));
  const GX = 3.3, GY = 2.4; let maxR = 1;
  cols.forEach((c, lv) => { maxR = Math.max(maxR, c.length); c.forEach((n, i) => n.pos.set((lv - maxL / 2) * GX, ((c.length - 1) / 2 - i) * GY, 0)); });
  x.frame((maxL + 1) * GX + 1, maxR * GY + 1.2, 0, 0, 2.5);
  x.view(0, 0.05);
  nodes.forEach((n) => {
    const g = new THREE.Group(); g.position.copy(n.pos); x.add(g); n.g = g;
    const b = x.box(1.9, 1.1, 0.4, '#312e81', 0.95, g); x.edges(b, COL.purple, 0.9);
    const t = x.label(n.label, { size: 0.42, mono: true, color: '#fff' }, g); t.position.z = 0.28;
    n.vl = x.label(n.value ? `value ${n.value}` : '', { size: 0.3, mono: true, color: COL.cyan }, g); n.vl.position.set(0, 0.85, 0.2); x.hide(n.vl);
    n.gl = x.label(n.grad ? `grad ${n.grad}` : '', { size: 0.3, mono: true, color: COL.orange }, g); n.gl.position.set(0, -0.85, 0.2); x.hide(n.gl);
    x.hide(g);
  });
  const eg = edges.map((e) => { const d = e.b.pos.clone().sub(e.a.pos).normalize(); const a = e.a.pos.clone().addScaledVector(d, 1.15), b = e.b.pos.clone().addScaledVector(d, -1.15); const g = x.arrow([a, b], COL.grey, 0.035); x.hide(g); return { ...e, from: a, to: b, g }; });
  const dot = (c: string) => { const b = x.ball(c, 0.17); x.hide(b); return b; };
  const flowDot = async (list: typeof eg, rev: boolean, c: string) => {
    await Promise.all(list.map(async (e) => {
      const d = dot(c), f = rev ? e.to : e.from, t = rev ? e.from : e.to; d.position.copy(f); d.position.z = 0.3; x.alpha(d, 1);
      await x.tween(0.9, (k) => { d.position.lerpVectors(f, t, k); d.position.z = 0.3; });
      await x.fade(d, 0, 0.15); x.disposeObj(d); d.parent?.remove(d);
    }));
  };
  const hasV = nodes.some((n) => n.value), hasG = nodes.some((n) => n.grad);
  const steps: Step[] = [{ t: 'A computation graph. Each node is one operation or number.', async run() { await Promise.all(nodes.map((n, i) => x.pop(n.g!, 0.4, i * 0.1))); eg.forEach((e, i) => x.fade(e.g, 1, 0.4, i * 0.05)); } }];
  steps.push({
    t: 'Forward pass: values flow left → right.',
    async run() {
      for (let lv = 0; lv <= maxL; lv++) {
        const out = eg.filter((e) => e.a.level === lv);
        if (lv === 0) cols.get(0)!.forEach((n) => x.fade(n.vl!, 1, 0.3));
        if (out.length) await flowDot(out, false, COL.cyan);
        cols.get(lv + 1)?.forEach((n) => { x.fade(n.vl!, 1, 0.3); x.pulse(n.g!, 0.12, 0.4); });
        await x.wait(0.15);
      }
      if (!hasV) x.wait(0);
    },
  });
  steps.push({
    t: 'Backward pass: gradients flow right → left (chain rule).',
    async run() {
      for (let lv = maxL; lv >= 0; lv--) {
        const inc = eg.filter((e) => e.b.level === lv + 1 && e.a.level === lv);
        if (lv === maxL) cols.get(maxL)!.forEach((n) => { x.fade(n.gl!, 1, 0.3); });
        if (inc.length) await flowDot(inc, true, COL.orange);
        cols.get(lv)?.forEach((n) => { x.fade(n.gl!, 1, 0.3); x.pulse(n.g!, 0.12, 0.4); });
        await x.wait(0.15);
      }
      if (!hasG) x.wait(0);
    },
  });
  return steps;
}
