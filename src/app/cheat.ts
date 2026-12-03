import type { Course, Stage } from '../types';
import { btn, ibtn, h } from './util';
import { icon } from './ui/icons';

const COLORS = ['#a855f7', '#22d3ee', '#f472b6', '#facc15', '#4ade80', '#fb923c'];

export function cheatScreen(root: HTMLElement, course: Course, stage: Stage): () => void {
  const rows: { el: HTMLElement; code: HTMLElement; note: HTMLElement; text: string }[] = [];
  const list = h('div', 'cheat');
  stage.cheatsheet.forEach((g, gi) => {
    const color = COLORS[gi % COLORS.length];
    const grp = h('div', 'cgroup');
    grp.style.setProperty('--c', color);
    const rowsBox = h('div', 'crows');
    for (const r of g.rows) {
      const code = h('code', 'ccode'); const note = h('div', 'cnote', r.note);
      const el = h('div', 'crow hidden', '', [h('div', 'clabel', r.label), code, note]);
      rows.push({ el, code, note, text: r.code });
      rowsBox.append(el);
    }
    grp.append(h('div', 'gtag', g.group), rowsBox);
    list.append(grp);
  });

  let row = 0, ch = 0, playing = true, speed = 1, timer = 0;
  const cur = () => rows[row];
  const showAll = () => {
    rows.forEach((r) => { r.el.classList.remove('hidden', 'cur'); r.code.textContent = r.text; r.note.classList.add('on'); });
    row = rows.length; playing = false; sync();
  };
  function tick() {
    if (!playing) return;
    const r = cur();
    if (!r) { playing = false; sync(); return; }
    if (ch === 0) {
      rows.forEach((x) => x.el.classList.remove('cur'));
      r.el.classList.remove('hidden'); r.el.classList.add('cur');
      r.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    if (ch < r.text.length) { ch++; r.code.textContent = r.text.slice(0, ch); timer = window.setTimeout(tick, 45 / speed); }
    else { r.note.classList.add('on'); row++; ch = 0; timer = window.setTimeout(tick, 900 / speed); }
  }
  const play = ibtn('pause', '', 'icon', () => { playing = !playing; if (playing) { if (row >= rows.length) reset(); else tick(); } sync(); });
  const spd = btn('1x', '', () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; spd.textContent = speed + 'x'; });
  const sync = () => { play.replaceChildren(icon(playing ? 'pause' : 'play', 22)); play.setAttribute('aria-label', playing ? 'Pause' : 'Play'); };
  function reset() {
    clearTimeout(timer);
    rows.forEach((r) => { r.el.classList.add('hidden'); r.el.classList.remove('cur'); r.code.textContent = ''; r.note.classList.remove('on'); });
    row = 0; ch = 0; playing = true; sync(); tick();
  }
  root.append(
    h('div', 'topbar', '', [ibtn('close', '', 'icon', () => { location.hash = `#/course/${course.id}`; }), h('div', 'title', 'Cheat sheet')]),
    h('div', 'ccard rise', '', [h('h1', 'ctitle', stage.title), h('p', 'cap', course.title + ' · cheat sheet'), list]),
    h('div', 'navbar', '', [play, spd, ibtn('replay', '', 'icon', reset), btn('Show all', 'primary', () => { clearTimeout(timer); showAll(); })]),
  );
  tick();
  return () => clearTimeout(timer);
}
