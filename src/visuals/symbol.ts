import * as THREE from 'three';
import { COL, Ctx, Step, str } from './core';

export function symbol(x: Ctx, p: Record<string, any>): Step[] {
  const text = str(p.text, '?').slice(0, 12) || '?';
  x.frame(7, 4, 0, 0, 3);
  x.view(0, 0.05);
  // canvas texture of the symbol (front: purple->cyan gradient, back layers: dark)
  const mk = (front: boolean) => {
    const fs = 220, c = document.createElement('canvas'), g = c.getContext('2d')!;
    const font = `700 ${fs}px ui-monospace,Menlo,Consolas,monospace`;
    g.font = font;
    const w = Math.ceil(g.measureText(text).width + 60); c.width = w; c.height = Math.ceil(fs * 1.4);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (front) { const gr = g.createLinearGradient(0, 0, w, c.height); gr.addColorStop(0, '#c4b5fd'); gr.addColorStop(1, COL.cyan); g.fillStyle = gr; }
    else g.fillStyle = '#4c1d95';
    g.fillText(text, w / 2, c.height / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    return { t, ar: w / c.height };
  };
  const f = mk(true), b = mk(false);
  const H = Math.min(3, 5.6 / f.ar);
  const root = new THREE.Group(); x.add(root);
  const mkPlane = (tex: THREE.Texture, ar: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(H * ar, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.position.z = z; root.add(m); return m;
  };
  for (let i = 0; i < 7; i++) mkPlane(b.t, b.ar, -0.05 * (i + 1));
  mkPlane(f.t, f.ar, 0.02);
  // glow halo
  const gc = document.createElement('canvas'); gc.width = gc.height = 128;
  const gg = gc.getContext('2d')!, rg = gg.createRadialGradient(64, 64, 4, 64, 64, 64);
  rg.addColorStop(0, 'rgba(139,92,246,.7)'); rg.addColorStop(1, 'rgba(139,92,246,0)');
  gg.fillStyle = rg; gg.fillRect(0, 0, 128, 128);
  const gt = new THREE.CanvasTexture(gc);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(H * f.ar * 1.8, H * 1.9), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.z = -0.6; x.add(halo);
  x.hide(root, halo);
  let swing = false;
  x.onFrame((_dt, t) => { if (swing) { root.rotation.y = Math.sin(t * 1.2) * 0.35; halo.scale.setScalar(1 + 0.06 * Math.sin(t * 3)); } });
  return [
    {
      t: `This is the symbol:  ${text}`,
      async run() {
        root.rotation.y = Math.PI * 4; root.scale.setScalar(0.1);
        const a = x.tween(1.3, (k) => { root.rotation.y = Math.PI * 4 * (1 - k); root.scale.setScalar(0.1 + 0.9 * k); x.alpha(root, Math.min(1, k * 3)); });
        await a; swing = true;
      },
    },
    { t: 'Look at its shape. You will see it often.', run() { x.fade(halo, 1, 0.8); x.pulse(root, 0.15, 0.7); } },
  ];
}
