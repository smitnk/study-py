// Shared kit for the 2D animated SVG teaching diagrams (ids starting "d2-"). Pure inline SVG + CSS transitions + WAAPI, offline.
import type { VisualHandle } from '../index';

export const C = {
  bg: '#0b0f1a', panel: '#111827', line: '#243044', purple: '#8b5cf6', cyan: '#22d3ee', green: '#34d399',
  orange: '#fb923c', red: '#f87171', text: '#e5e7eb', dim: '#9ca3af', off: '#1f2937',
};
export const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
export const SANS = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
export const W = 340, H = 244;           // scene size in viewBox units (caption sits below)
export const CW = 8.4;                   // mono char width at 14px

const NS = 'http://www.w3.org/2000/svg';
type Attrs = Record<string, string | number>;
export function h(tag: string, attrs: Attrs = {}, parent?: Element, text?: string): SVGElement {
  const n = document.createElementNS(NS, tag) as SVGElement;
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  if (tag === 'text' || tag === 'tspan') n.style.whiteSpace = 'pre'; // keep code indentation
  if (text != null) n.textContent = text;
  parent?.appendChild(n);
  return n;
}
export interface TxtOpts { size?: number; fill?: string; mono?: boolean; anchor?: 'start' | 'middle' | 'end'; weight?: number | string }
export function txt(parent: Element, x: number, y: number, s: string, o: TxtOpts = {}): SVGTextElement {
  return h('text', {
    x, y, 'font-size': o.size ?? 14, fill: o.fill ?? C.text, 'font-family': o.mono ? MONO : SANS,
    'text-anchor': o.anchor ?? 'start', 'font-weight': o.weight ?? 500, 'dominant-baseline': 'central',
  }, parent, s) as SVGTextElement;
}
export const place = (n: SVGElement, x: number, y: number) => { n.style.transform = `translate(${x}px,${y}px)`; };
export const showEl = (n: SVGElement, on = true) => { n.style.opacity = on ? '1' : '0'; };
/** Clip long text so it fits `max` chars. */
export const clip = (s: string, max: number) => (s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s);

export interface Sc {
  g: SVGGElement; fx: boolean;
  later(fn: () => void, ms: number): void;
  /** Typewriter. */
  type(node: SVGElement, s: string, totalMs?: number): void;
  /** Pop-in (scale + fade). Node must not use style.transform. */
  pop(n: SVGElement, ms?: number): void;
  /** Flash a colour on an element's fill/stroke. */
  flash(n: SVGElement, color: string, back: string, prop?: 'fill' | 'stroke', ms?: number): void;
  /** Draw a path from its start to its end. */
  draw(p: SVGElement, ms?: number): void;
  /** Fade-in an element after a delay. */
  fadeIn(n: SVGElement, delay?: number, ms?: number): void;
}
export interface Step { t: string; run: () => void }
export type SBuilder = (sc: Sc, p: Record<string, any>) => Step[];

const CSS = `.t{transition:opacity .3s ease,transform .45s cubic-bezier(.4,0,.2,1),fill .3s ease,stroke .3s ease,stroke-width .3s ease}
.nofx .t{transition:none}`;
let uid = 0;
export const nextId = (p: string) => `${p}${++uid}`;

export function svgRuntime(el: HTMLElement, builder: SBuilder | undefined, params: Record<string, any>, fallbackCaption: string): VisualHandle {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  if (el.clientHeight < 80) el.style.minHeight = '300px';
  el.style.background = C.bg; el.style.overflow = 'hidden';
  const fx = !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const svg = h('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid meet', role: 'img', 'aria-label': fallbackCaption || 'diagram' }) as SVGSVGElement;
  svg.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:calc(100% - 54px);display:block;touch-action:pan-y;';
  if (!fx) svg.classList.add('nofx');
  const cap = document.createElement('div');
  cap.style.cssText = 'position:absolute;left:8px;right:8px;bottom:8px;padding:6px 10px;border-radius:10px;background:rgba(11,15,26,.82);color:#e5e7eb;font:600 14px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none;';
  el.append(svg, cap);

  const timers = new Set<number>();
  let steps: Step[] = [], idx = 0, dead = false;
  const later = (fn: () => void, ms: number) => {
    if (!fx || ms <= 0) { fn(); return; }
    const id = window.setTimeout(() => { timers.delete(id); if (!dead) { try { fn(); } catch { /* ignore */ } } }, ms);
    timers.add(id);
  };
  const anim = (n: SVGElement, kf: Keyframe[], ms: number, o: KeyframeAnimationOptions = {}) => {
    if (!fx || typeof n.animate !== 'function') return;
    try { n.animate(kf, { duration: ms, easing: 'cubic-bezier(.4,0,.2,1)', ...o }); } catch { /* ignore */ }
  };
  const sc: Sc = {
    g: null as unknown as SVGGElement, fx, later,
    type(node, s, totalMs = 600) {
      if (!fx || s.length < 2) { node.textContent = s; return; }
      const per = Math.max(12, Math.min(40, totalMs / s.length));
      node.textContent = '';
      for (let i = 1; i <= s.length; i++) later(() => { node.textContent = s.slice(0, i); }, i * per);
    },
    pop(n, ms = 380) {
      n.style.transformBox = 'fill-box'; n.style.transformOrigin = 'center';
      anim(n, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], ms);
    },
    flash(n, color, back, prop = 'fill', ms = 700) {
      n.style.transformBox = 'fill-box'; n.style.transformOrigin = 'center';
      anim(n, [{ [prop]: color, transform: 'scale(1.3)' }, { [prop]: color, transform: 'scale(1.3)', offset: 0.35 }, { [prop]: back, transform: 'scale(1)' }], ms);
    },
    draw(p, ms = 600) {
      p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1';
      anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], ms, { fill: 'backwards' });
    },
    fadeIn(n, delay = 0, ms = 250) { anim(n, [{ opacity: 0 }, { opacity: 1 }], ms, { delay, fill: 'backwards' }); },
  };

  const showCap = (i: number) => {
    cap.textContent = '';
    const n = document.createElement('span');
    n.style.cssText = 'color:#8b5cf6;margin-right:6px;font-weight:700';
    n.textContent = steps.length > 1 ? `${i + 1}/${steps.length}` : '';
    cap.append(n, steps[i].t || fallbackCaption);
  };
  const go = (i: number) => {
    idx = i; showCap(i);
    try { steps[i].run(); } catch { /* keep going */ }
  };
  const start = () => {
    timers.forEach((id) => clearTimeout(id)); timers.clear();
    svg.replaceChildren();
    h('style', {}, svg, CSS);
    const g = h('g', {}, svg) as SVGGElement; sc.g = g;
    try { steps = builder ? builder(sc, params || {}) : []; } catch { steps = []; }
    if (!steps.length) steps = [{ t: fallbackCaption, run() { /* nothing */ } }];
    go(0);
  };
  start();

  return {
    next() { if (dead || idx + 1 >= steps.length) return false; go(idx + 1); return true; },
    reset() { if (!dead) start(); },
    dispose() {
      if (dead) return;
      dead = true; timers.forEach((id) => clearTimeout(id)); timers.clear();
      svg.remove(); cap.remove();
    },
  };
}

/** Arrow head (small triangle) at x,y pointing in dir. */
export function head(parent: Element, x: number, y: number, dir: 'r' | 'l' | 'd' | 'u', color: string): SVGElement {
  const d = { r: `M${x} ${y} l-9 -5 l0 10z`, l: `M${x} ${y} l9 -5 l0 10z`, d: `M${x} ${y} l-5 -9 l10 0z`, u: `M${x} ${y} l-5 9 l10 0z` }[dir];
  return h('path', { d, fill: color }, parent);
}

let clipN = 0;
export interface CodePanel { setLine(i: number, color?: string): void; clear(): void }
/** A code box with a highlighted current line and a sliding arrow. rows = visible lines (scrolls if more). */
export function codePanel(parent: Element, x: number, y: number, w: number, rows: number, lines: string[], o: { title?: string; color?: string } = {}): CodePanel {
  const RH = 21, top = o.title ? 22 : 4, hgt = top + rows * RH + 4;
  const root = h('g', {}, parent);
  h('rect', { x, y, width: w, height: hgt, rx: 10, fill: C.panel, stroke: C.line }, root);
  if (o.title) txt(root, x + 12, y + 12, o.title, { size: 14, fill: o.color ?? C.dim, weight: 700 });
  const id = nextId('cp');
  const cp = h('clipPath', { id }, root); h('rect', { x: x + 1, y: y + top, width: w - 2, height: rows * RH }, cp);
  const clipG = h('g', { 'clip-path': `url(#${id})` }, root);
  const sc = h('g', { class: 't' }, clipG) as SVGGElement;
  const maxc = Math.floor((w - 50) / CW);
  const hl = h('rect', { class: 't', x: x + 3, y: 0, width: w - 6, height: RH - 1, rx: 5, fill: o.color ?? C.purple, 'fill-opacity': 0.28, stroke: o.color ?? C.purple }, sc) as SVGElement;
  const arrow = h('path', { class: 't', d: 'M0 -6 L9 0 L0 6z', fill: o.color ?? C.purple }, sc) as SVGElement;
  const texts: SVGElement[] = [];
  lines.forEach((l, i) => {
    const cy = y + top + i * RH + RH / 2;
    txt(sc, x + 22, cy, String(i + 1), { size: 12, fill: '#6b7280', mono: true });
    texts.push(txt(sc, x + 44, cy, clip(l, maxc), { size: 14, mono: true, fill: C.dim }));
  });
  hl.style.opacity = '0'; arrow.style.opacity = '0';
  const setLine = (i: number, color?: string) => {
    const ok = i >= 0 && i < lines.length;
    const col = color ?? o.color ?? C.purple;
    hl.style.opacity = ok ? '1' : '0'; arrow.style.opacity = ok ? '1' : '0';
    hl.style.fill = col; hl.style.stroke = col; arrow.style.fill = col;
    texts.forEach((t, k) => { t.style.fill = k === i ? C.text : C.dim; });
    if (!ok) return;
    const cy = y + top + i * RH + RH / 2;
    place(hl, 0, cy - RH / 2 + 0.5 - 0); hl.setAttribute('y', '0'); arrow.setAttribute('transform', '');
    place(arrow, x + 10, cy);
    const start = Math.max(0, Math.min(lines.length - rows, i - Math.floor(rows / 2)));
    place(sc, 0, -start * RH);
  };
  return { setLine, clear: () => setLine(-1) };
}
