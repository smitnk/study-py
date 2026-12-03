// Shared helpers for all Three.js teaching visuals: renderer, camera, tweens, labels, caption, orbit.
import * as THREE from 'three';

export const COL = {
  bg: '#0b0f1a', purple: '#8b5cf6', cyan: '#22d3ee', green: '#34d399', orange: '#fb923c',
  red: '#f87171', text: '#e5e7eb', blue: '#60a5fa', pink: '#f472b6', grey: '#6b7280', dark: '#1f2937',
};

export interface Step { t: string; run: () => Promise<void> | void }
export type Builder = (x: Ctx, p: Record<string, any>) => Step[];

// ---- defensive param readers ----
export const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
export const str = (v: unknown, d = ''): string =>
  v == null ? d : typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v);
export const num = (v: unknown, d = 0): number => (typeof v === 'number' && isFinite(v) ? v : d);
export const fmt = (n: number): string => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

export const ease = {
  lin: (t: number) => t,
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  inout: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t: number) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
};

interface Tw { t: number; dur: number; fn: (k: number) => void; ez: (t: number) => number; res: () => void }
export interface LabelOpts { size?: number; color?: string; mono?: boolean; bg?: string; bold?: boolean; flat?: boolean; pad?: number; border?: string }

export class Ctx {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  group = new THREE.Group();
  aspect = 1;
  fw = 8; fh = 5; cx = 0; cy = 0; depth = 2;
  baseYaw = 0; basePitch = 0.1;
  ox = 0; oy = 0; tox = 0; toy = 0; // orbit offset (current, target)
  private tws: Tw[] = [];
  private fns: ((dt: number, t: number) => void)[] = [];
  time = 0;

  constructor() {
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.2));
    const d = new THREE.DirectionalLight(0xffffff, 2.2);
    d.position.set(3, 5, 7);
    this.scene.add(d);
    this.scene.add(this.group);
  }

  /** Remove everything the visual created (keeps lights). */
  clear() {
    this.disposeObj(this.group);
    this.group.clear();
    this.tws = []; this.fns = [];
    this.fw = 8; this.fh = 5; this.cx = 0; this.cy = 0; this.depth = 2;
    this.baseYaw = 0; this.basePitch = 0.1;
  }
  disposeObj(o: THREE.Object3D) {
    o.traverse((c) => {
      const a = c as any;
      a.geometry?.dispose?.();
      const ms = a.material ? (Array.isArray(a.material) ? a.material : [a.material]) : [];
      for (const m of ms) { m.map?.dispose?.(); m.dispose?.(); }
    });
  }

  /** World size that must fit on screen (at z=0), centre and extra depth. */
  frame(w: number, h: number, cx = 0, cy = 0, depth = 2) { this.fw = w * 1.1; this.fh = h * 1.1; this.cx = cx; this.cy = cy; this.depth = depth; }
  view(yaw: number, pitch: number) { this.baseYaw = yaw; this.basePitch = pitch; }

  placeCamera() {
    const th = Math.tan((this.camera.fov * Math.PI) / 360);
    const d = Math.max(this.fh / 2 / th, this.fw / 2 / (th * this.aspect)) + this.depth;
    const yaw = this.baseYaw + this.ox, pitch = this.basePitch + this.oy;
    this.camera.position.set(this.cx + d * Math.sin(yaw) * Math.cos(pitch), this.cy + d * Math.sin(pitch), d * Math.cos(yaw) * Math.cos(pitch));
    this.camera.lookAt(this.cx, this.cy, 0);
  }

  update(dt: number) {
    this.time += dt;
    const k = 1 - Math.exp(-dt * 6);
    this.ox += (this.tox - this.ox) * k; this.oy += (this.toy - this.oy) * k;
    for (const tw of this.tws.slice()) {
      tw.t += dt;
      if (tw.t < 0) continue;
      const k2 = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.ez(k2));
      if (k2 >= 1) { this.tws.splice(this.tws.indexOf(tw), 1); tw.res(); }
    }
    for (const f of this.fns) f(dt, this.time);
    this.placeCamera();
  }

  onFrame(fn: (dt: number, t: number) => void) { this.fns.push(fn); }
  tween(dur: number, fn: (k: number) => void, o: { ez?: (t: number) => number; delay?: number } = {}): Promise<void> {
    return new Promise((res) => this.tws.push({ t: -(o.delay || 0), dur: Math.max(dur, 0.001), fn, ez: o.ez || ease.inout, res }));
  }
  wait(s: number) { return this.tween(s, () => {}); }

  // ---- object helpers ----
  add<T extends THREE.Object3D>(o: T, parent: THREE.Object3D = this.group): T { parent.add(o); return o; }
  mat(color: string, op = 1) { return new THREE.MeshLambertMaterial({ color, transparent: true, opacity: op }); }
  mesh(geo: THREE.BufferGeometry, color: string, op = 1, parent: THREE.Object3D = this.group) {
    const m = new THREE.Mesh(geo, this.mat(color, op));
    if (op < 1) m.material.depthWrite = false;
    parent.add(m);
    return m;
  }
  box(w: number, h: number, d: number, color: string, op = 1, parent?: THREE.Object3D) { return this.mesh(new THREE.BoxGeometry(w, h, d), color, op, parent); }
  edges(m: THREE.Mesh, color = COL.text, op = 0.6) {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color, transparent: true, opacity: op }));
    m.add(l);
    return l;
  }
  line(pts: THREE.Vector3[], color: string, op = 1, parent: THREE.Object3D = this.group) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: op }));
    parent.add(l);
    return l;
  }
  /** Arrow through points (thin cylinders + cone head at the last point). */
  arrow(pts: THREE.Vector3[], color: string, r = 0.035, parent: THREE.Object3D = this.group) {
    const g = new THREE.Group();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1];
      const dir = b.clone().sub(a), len = dir.length();
      if (len < 1e-4) continue;
      dir.normalize();
      const last = i + 2 === pts.length;
      const L = last ? Math.max(0.01, len - 0.22) : len;
      const s = this.mesh(new THREE.CylinderGeometry(r, r, L, 6), color, 1, g);
      s.position.copy(a).addScaledVector(dir, L / 2);
      s.quaternion.setFromUnitVectors(up, dir);
      if (last) {
        const h = this.mesh(new THREE.ConeGeometry(r * 4, 0.26, 8), color, 1, g);
        h.position.copy(b).addScaledVector(dir, -0.13);
        h.quaternion.setFromUnitVectors(up, dir);
      }
    }
    parent.add(g);
    return g;
  }
  cross(color = COL.red, size = 0.8, parent: THREE.Object3D = this.group) {
    const g = new THREE.Group();
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const b = this.box(size, size * 0.16, size * 0.16, color, 1, g);
      b.rotation.z = a;
    }
    parent.add(g);
    return g;
  }

  label(text: string, o: LabelOpts = {}, parent: THREE.Object3D = this.group): THREE.Object3D {
    const fs = 64, pad = o.pad ?? (o.bg ? 22 : 8);
    const lines = (text === '' ? ' ' : text).split('\n');
    const font = `${o.bold === false ? '' : '600 '}${fs}px ${o.mono ? 'ui-monospace,Menlo,Consolas,monospace' : 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif'}`;
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = font;
    const tw = Math.min(1900, Math.max(...lines.map((l) => g.measureText(l).width)));
    const lh = fs * 1.2;
    c.width = Math.ceil(tw + pad * 2); c.height = Math.ceil(lines.length * lh + pad * 2);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (o.bg) {
      const r = Math.min(24, c.height / 3);
      g.fillStyle = o.bg; g.beginPath();
      g.moveTo(r, 0); g.arcTo(c.width, 0, c.width, c.height, r); g.arcTo(c.width, c.height, 0, c.height, r);
      g.arcTo(0, c.height, 0, 0, r); g.arcTo(0, 0, c.width, 0, r); g.closePath(); g.fill();
      if (o.border) { g.strokeStyle = o.border; g.lineWidth = 4; g.stroke(); }
    }
    g.fillStyle = o.color || COL.text;
    lines.forEach((l, i) => g.fillText(l, c.width / 2, pad + lh * (i + 0.5), 1900));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const wh = (o.size ?? 0.4) * 1.4 * lines.length * (c.height / (lines.length * lh));
    let obj: THREE.Object3D;
    if (o.flat) obj = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    else obj = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    obj.scale.set(wh * (c.width / c.height), wh, 1);
    parent.add(obj);
    return obj;
  }
  /** Set the text of an existing label by replacing it (returns the new one). */
  relabel(old: THREE.Object3D, text: string, o: LabelOpts = {}) {
    const p = old.parent || this.group;
    const n = this.label(text, o, p);
    n.position.copy(old.position);
    p.remove(old); this.disposeObj(old);
    return n;
  }

  // ---- animation helpers ----
  alpha(o: THREE.Object3D, a: number) {
    o.traverse((c) => {
      const m = (c as any).material;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) {
        if (mm.userData.b === undefined) mm.userData.b = mm.opacity;
        mm.opacity = mm.userData.b * a; mm.transparent = true;
      }
    });
    o.userData.a = a; o.visible = a > 0.003;
  }
  hide(...os: THREE.Object3D[]) { os.forEach((o) => this.alpha(o, 0)); }
  fade(o: THREE.Object3D, to = 1, dur = 0.4, delay = 0) {
    const from: number = o.userData.a ?? 1;
    return this.tween(dur, (k) => this.alpha(o, from + (to - from) * k), { delay, ez: ease.out });
  }
  pop(o: THREE.Object3D, dur = 0.5, delay = 0) {
    const s0 = o.scale.clone();
    return this.tween(dur, (k) => { o.scale.copy(s0).multiplyScalar(Math.max(k, 0.001)); this.alpha(o, Math.min(1, k * 2.5)); }, { ez: ease.back, delay });
  }
  move(o: THREE.Object3D, to: THREE.Vector3, dur = 0.7, lift = 0, delay = 0) {
    const f = o.position.clone();
    return this.tween(dur, (k) => { o.position.lerpVectors(f, to, k); o.position.y += lift * Math.sin(Math.PI * k); }, { delay });
  }
  pulse(o: THREE.Object3D, amt = 0.25, dur = 0.5) {
    const s0 = o.scale.clone();
    return this.tween(dur, (k) => o.scale.copy(s0).multiplyScalar(1 + amt * Math.sin(Math.PI * k)));
  }
  tint(m: THREE.Mesh, color: string, dur = 0.4) {
    const mat = m.material as THREE.MeshLambertMaterial, f = mat.color.clone(), t = new THREE.Color(color);
    return this.tween(dur, (k) => mat.color.lerpColors(f, t, k));
  }
  /** Glowing ball (emissive look via additive halo). */
  ball(color: string, r = 0.2, parent: THREE.Object3D = this.group) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true }));
    const h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.9, 12, 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }));
    g.add(m, h); parent.add(g);
    return g;
  }
}

// ---------------------------------------------------------------------------
export interface VisualHandleLike { next(): boolean; reset(): void; dispose(): void }

export function runtime(el: HTMLElement, builder: Builder | undefined, params: Record<string, any>, fallbackCaption: string): VisualHandleLike {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  if (el.clientHeight < 80) el.style.minHeight = '260px';
  el.style.background = COL.bg; el.style.overflow = 'hidden';
  const x = new Ctx();
  let renderer: THREE.WebGLRenderer | null = null;
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;position:absolute;inset:0;touch-action:pan-y;';
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    renderer.setClearColor(COL.bg, 1);
  } catch { renderer = null; }
  const cap = document.createElement('div');
  cap.style.cssText = 'position:absolute;left:8px;right:8px;bottom:8px;padding:6px 10px;border-radius:10px;background:rgba(11,15,26,.82);color:#e5e7eb;font:600 14px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none;';
  el.append(canvas, cap);

  let steps: Step[] = [], idx = 0, dead = false, raf = 0, last = 0;
  const showCap = (i: number) => {
    cap.textContent = '';
    const n = document.createElement('span');
    n.style.cssText = 'color:#8b5cf6;margin-right:6px;font-weight:700';
    n.textContent = steps.length > 1 ? `${i + 1}/${steps.length}` : '';
    cap.append(n, steps[i].t || fallbackCaption);
  };
  const go = (i: number) => {
    idx = i; showCap(i);
    try { const r = steps[i].run(); if (r && (r as Promise<void>).catch) (r as Promise<void>).catch(() => {}); } catch { /* keep going */ }
  };
  const start = () => {
    x.clear(); x.ox = x.oy = x.tox = x.toy = 0;
    try { steps = builder ? builder(x, params || {}) : []; } catch { steps = []; }
    if (!steps.length) steps = [{ t: fallbackCaption, run() {} }];
    go(0);
  };

  const resize = () => {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    renderer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer?.setSize(w, h, false);
    x.aspect = w / h; x.camera.aspect = w / h; x.camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el); resize();

  const loop = (now: number) => {
    raf = 0;
    if (dead || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    try { x.update(dt); renderer?.render(x.scene, x.camera); } catch { /* never crash the page */ }
    raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && !dead && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const vis = () => kick();
  document.addEventListener('visibilitychange', vis);

  // gentle orbit by touch / mouse drag
  let drag: { id: number; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    x.tox = Math.max(-0.5, Math.min(0.5, (e.clientX - drag.x) * 0.006));
    x.toy = Math.max(-0.25, Math.min(0.25, (e.clientY - drag.y) * 0.004));
  };
  const up = () => { drag = null; x.tox = 0; x.toy = 0; };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', up);

  start(); kick();

  return {
    next() { if (dead || idx + 1 >= steps.length) return false; go(idx + 1); kick(); return true; },
    reset() { if (!dead) { start(); kick(); } },
    dispose() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', vis);
      ro.disconnect();
      x.clear(); x.scene.clear();
      renderer?.dispose(); renderer?.forceContextLoss?.();
      canvas.remove(); cap.remove();
    },
  };
}
