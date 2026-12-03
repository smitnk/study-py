import { icon } from './icons';
const NS = 'http://www.w3.org/2000/svg';
export const svg = (html: string, cls = '', vb = '0 0 24 24'): SVGSVGElement => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', vb); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = html; return s;
};

/** Home header: traces draw in, then current dots travel along them (CSS offset-path). */
export function circuitHeader(): SVGSVGElement {
  const traces = ['M0 40 H70 L90 20 H170 L190 40 H360', 'M0 74 H40 L60 54 H150 L170 74 H360', 'M120 100 V84 L140 64 H230 L250 84 H360'];
  const pads = [[70, 40], [170, 20], [40, 74], [150, 54], [230, 64]];
  let h = traces.map((d, i) => `<path class="tr" style="--i:${i}" d="${d}" pathLength="1"/>`).join('');
  h += pads.map(([x, y], i) => `<circle class="pad" style="--i:${i}" cx="${x}" cy="${y}" r="3.5"/>`).join('');
  h += traces.map((d, i) => `<circle class="dot" r="3" style="offset-path:path('${d}');--i:${i}"/>`).join('');
  return svg(h, 'cheader', '0 0 360 110');
}

/** Progress ring with emblem in the middle. */
export function ring(pct: number, course: string, color: string): HTMLElement {
  const r = 26, c = 2 * Math.PI * r;
  const box = document.createElement('div'); box.className = 'ring'; box.style.setProperty('--col', color);
  const s = svg(`<circle class="rb" cx="32" cy="32" r="${r}"/><circle class="rf" cx="32" cy="32" r="${r}" stroke-dasharray="${c}" style="--c:${c};--off:${c * (1 - pct / 100)}"/>`, '', '0 0 64 64');
  box.append(s, icon(course, 28, 'emb'));
  return box;
}

/** Spark burst: SVG-less tiny elements animated with WAAPI. Respects reduced motion. */
export function burst(host: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = ['#a855f7', '#22d3ee', '#facc15', '#4ade80', '#f472b6'];
  const s = svg('', 'burst', '-100 -100 200 200');
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + Math.random() * 0.4, d = 60 + Math.random() * 40;
    const el = document.createElementNS(NS, i % 3 ? 'rect' : 'circle');
    if (i % 3) { el.setAttribute('width', '6'); el.setAttribute('height', '3'); el.setAttribute('x', '-3'); el.setAttribute('y', '-1.5'); } else el.setAttribute('r', '2.5');
    el.setAttribute('fill', cols[i % cols.length]); s.append(el);
    el.animate([{ transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 20}px) rotate(${Math.random() * 540}deg) scale(.4)`, opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
  }
  host.append(s); setTimeout(() => s.remove(), 1500);
}
