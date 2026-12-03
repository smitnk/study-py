import { icon } from './ui/icons';
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '', kids: (Node | null)[] = []): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  kids.forEach((k) => k && e.append(k));
  return e;
}
export const btn = (text: string, cls: string, on: () => void) => {
  const b = h('button', 'btn ' + cls, text);
  b.onclick = on;
  return b;
};
/** Button with an SVG icon (before the label, or after when `after`). */
export const ibtn = (name: string, label: string, cls: string, on: () => void, after = false) => {
  const b = btn('', cls, on);
  const t = label ? h('span', '', label) : null;
  const i = icon(name, 20);
  if (label === '') b.setAttribute('aria-label', name);
  b.append(...(after ? [t, i] : [i, t]).filter(Boolean) as Node[]);
  return b;
};
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** markdown-lite: **bold**, `code`, blank line = paragraph */
export function md(src: string): HTMLElement {
  const box = h('div', 'md');
  for (const p of src.split(/\n\s*\n/)) {
    const el = h('p');
    el.innerHTML = esc(p.trim()).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
    box.append(el);
  }
  return box;
}

const KEY = 'cc.progress.v1';
type Store = { done: Record<string, boolean>; code: Record<string, string> };
const load = (): Store => { try { return { done: {}, code: {}, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { done: {}, code: {} }; } };
export const progress = {
  isDone: (id: string) => !!load().done[id],
  markDone(id: string) { const s = load(); s.done[id] = true; localStorage.setItem(KEY, JSON.stringify(s)); },
  getCode: (k: string) => load().code[k],
  setCode(k: string, v: string) { const s = load(); s.code[k] = v; localStorage.setItem(KEY, JSON.stringify(s)); },
};
