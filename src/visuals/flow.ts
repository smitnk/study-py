import * as THREE from 'three';
import { COL, Ctx, Step, arr, str } from './core';

interface N { id: string; label: string; kind: string; level: number; pos: THREE.Vector3; g?: THREE.Group; body?: THREE.Mesh }

export function flow(x: Ctx, p: Record<string, any>): Step[] {
  const nodes: N[] = arr(p.nodes).slice(0, 14).map((q, i) => ({ id: str(q?.id, 'n' + i), label: str(q?.label, str(q?.id)), kind: str(q?.kind, 'step'), level: 0, pos: new THREE.Vector3() }));
  if (!nodes.length) nodes.push({ id: 'a', label: 'start', kind: 'start', level: 0, pos: new THREE.Vector3() });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = arr(p.edges).filter((e) => byId.has(str(e?.from)) && byId.has(str(e?.to))).map((e) => ({ from: byId.get(str(e.from))!, to: byId.get(str(e.to))!, label: str(e.label) }));
  // BFS levels from first node (back edges ignored)
  const seen = new Set<N>([nodes[0]]); let q = [nodes[0]];
  while (q.length) { const nx: N[] = []; for (const a of q) for (const e of edges) if (e.from === a && !seen.has(e.to)) { e.to.level = a.level + 1; seen.add(e.to); nx.push(e.to); } q = nx; }
  let ml = Math.max(...[...seen].map((n) => n.level));
  for (const n of nodes) if (!seen.has(n)) n.level = ++ml;
  const rows = new Map<number, N[]>(); nodes.forEach((n) => { (rows.get(n.level) || rows.set(n.level, []).get(n.level)!).push(n); });
  const W = 3.4, H = 1.9; let maxRow = 1;
  rows.forEach((r, lv) => { maxRow = Math.max(maxRow, r.length); r.forEach((n, i) => n.pos.set((i - (r.length - 1) / 2) * W, -lv * H, 0)); });
  const levels = Math.max(...nodes.map((n) => n.level)) + 1;
  x.frame(Math.max(5, maxRow * W + 1.5), levels * H + 0.5, 0, -((levels - 1) * H) / 2, 2);
  x.view(0, 0.06);

  nodes.forEach((n) => {
    const g = new THREE.Group(); g.position.copy(n.pos); x.add(g); n.g = g;
    let b: THREE.Mesh;
    if (n.kind === 'decision') { b = x.mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.4, 4), COL.orange, 0.95, g); b.rotation.x = Math.PI / 2; b.scale.set(1.15, 1, 0.62); b.rotation.y = 0; }
    else if (n.kind === 'start' || n.kind === 'end') { b = x.mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.4, 20), n.kind === 'start' ? COL.green : COL.red, 0.95, g); b.rotation.x = Math.PI / 2; b.scale.set(1.9, 1, 1); }
    else b = x.box(2.5, 1, 0.4, COL.purple, 0.95, g);
    x.edges(b, '#fff', 0.4); n.body = b;
    const t = x.label(n.label, { size: n.label.length > 14 ? 0.26 : 0.32, mono: true, color: '#fff' }, g); t.position.z = 0.28;
    x.hide(g);
  });
  const curves = new Map<string, THREE.Vector3[]>();
  const eg = edges.map((e) => {
    const a = e.from.pos, b = e.to.pos; let pts: THREE.Vector3[];
    const V = (px: number, py: number) => new THREE.Vector3(px, py, 0);
    const off2 = e.to.kind === 'decision' ? 0.62 : 0.5;
    if (e.to.level <= e.from.level) { // back edge: go around the right side
      const sx = Math.max(a.x, b.x) + 2.2;
      pts = [V(a.x + (e.from.kind === 'decision' ? 1.4 : 1.3), a.y), V(sx, a.y), V(sx, b.y), V(b.x + (e.to.kind === 'decision' ? 1.4 : 1.3), b.y)];
    } else if (Math.abs(a.x - b.x) < 0.01) pts = [V(a.x, a.y - (e.from.kind === 'decision' ? 0.62 : 0.5)), V(b.x, b.y + off2)];
    else { const sg = Math.sign(b.x - a.x); pts = [V(a.x + sg * (e.from.kind === 'decision' ? 1.4 : 1.3), a.y), V(b.x, a.y), V(b.x, b.y + off2)]; }
    curves.set(e.from.id + '>' + e.to.id, pts);
    const g = x.arrow(pts, COL.grey, 0.04);
    const mid = pts[0].clone().lerp(pts[1], 0.5);
    let l: THREE.Object3D | null = null;
    if (e.label) { l = x.label(e.label, { size: 0.3, color: COL.cyan, bg: '#0b0f1a', mono: true, pad: 8 }); l.position.set(mid.x + (pts.length === 2 ? 0.5 : 0), mid.y + (pts.length === 2 ? 0 : 0.28), 0.1); x.hide(l); }
    x.hide(g); return { g, l };
  });
  const ball = x.ball(COL.cyan, 0.22); x.hide(ball);

  const path = arr(p.path).map((v) => byId.get(str(v))).filter((v): v is N => !!v).slice(0, 14);
  const glow = (n: N) => { x.tint(n.body!, '#ffffff', 0.2).then(() => x.tint(n.body!, n.kind === 'decision' ? COL.orange : n.kind === 'start' ? COL.green : n.kind === 'end' ? COL.red : COL.purple, 0.5)); x.pulse(n.g!, 0.12, 0.6); };
  const steps: Step[] = [
    { t: 'A flowchart. Boxes are steps. Diamond is a question.', async run() { await Promise.all(nodes.map((n, i) => x.pop(n.g!, 0.4, i * 0.1))); } },
    { t: 'Arrows show the way. Labels (yes / no) choose the branch.', run() { eg.forEach((e, i) => { x.fade(e.g, 1, 0.4, i * 0.08); if (e.l) x.fade(e.l, 1, 0.4, i * 0.08 + 0.2); }); } },
  ];
  path.forEach((n, i) => steps.push({
    t: i === 0 ? `Start here: ${n.label}` : `${n.kind === 'decision' ? 'Question' : 'Go to'}: ${n.label}`,
    async run() {
      if (i === 0) { ball.position.copy(n.pos).setZ(0.4); await x.fade(ball, 1, 0.3); glow(n); return; }
      const prev = path[i - 1]; const pts = curves.get(prev.id + '>' + n.id) || [prev.pos, n.pos];
      const seg: number[] = []; let tot = 0; for (let k = 0; k + 1 < pts.length; k++) { const l = pts[k].distanceTo(pts[k + 1]); seg.push(l); tot += l; }
      await x.tween(0.4 + tot * 0.18, (k) => {
        let d = k * tot, s = 0; while (s < seg.length - 1 && d > seg[s]) { d -= seg[s]; s++; }
        const a = pts[s], b = pts[s + 1] || a; ball.position.lerpVectors(a, b, seg[s] ? d / seg[s] : 1); ball.position.z = 0.4;
      });
      glow(n);
    },
  }));
  return steps;
}
