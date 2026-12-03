// Inline SVG icon set. 24x24 viewBox, stroke = currentColor. No emoji in UI chrome.
const P: Record<string, string> = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.2"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
  replay: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  sheet: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  play2: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 10l3 2-3 2M12 15h5"/>',
  hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.4.4.5.8.5 1.1h6c0-.3.1-.7.5-1.1A6 6 0 0 0 12 3z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  // course emblems (filled-line art, 48 box scaled)
  python: '<path d="M12 3c-4 0-4 2-4 3v2h4v1H6c-2 0-3 2-3 4s1 4 3 4h2v-3c0-2 2-3 3-3h4c2 0 3-1 3-3V6c0-2-3-3-6-3z"/><path d="M12 21c4 0 4-2 4-3v-2h-4v-1h6c2 0 3-2 3-4s-1-4-3-4h-2v3c0 2-2 3-3 3H9c-2 0-3 1-3 3v2c0 2 3 3 6 3z"/><circle cx="10" cy="5.5" r=".6" fill="currentColor"/><circle cx="14" cy="18.5" r=".6" fill="currentColor"/>',
  rust: '<circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  torch: '<path d="M12 2.5c2.5 3 5.5 5.5 5.5 9.5a5.5 5.5 0 0 1-11 0c0-4 3-6.5 5.5-9.5z"/><circle cx="12" cy="13" r="1.6"/><path d="M12 14.6V18M9.5 12l-3-1M14.5 12l3-1"/>',
};
export function icon(name: string, size = 24, cls = ''): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', String(size)); s.setAttribute('height', String(size));
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ic ' + cls);
  s.innerHTML = P[name] ?? '';
  return s;
}
export const COURSE_COLOR: Record<string, string> = { python: '#facc15', rust: '#fb923c', torch: '#f472b6' };
