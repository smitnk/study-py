import { courses } from '../content';
import type { Lang } from '../types';
import { btn, h, progress } from './util';
import { createEditor } from './editor';
import { runPanel } from './runpanel';

const pct = (ids: string[]) => (ids.length ? Math.round((ids.filter(progress.isDone).length / ids.length) * 100) : 0);

export function homeScreen(root: HTMLElement) {
  root.append(h('div', 'hero', '', [h('h1', '', 'CodeCircuit Academy'), h('p', 'cap', 'Learn code like you read a circuit. Works offline.')]));
  for (const c of courses) {
    const p = pct(c.stages.flatMap((s) => s.lessons.map((l) => l.id)));
    const card = h('a', 'card course', '', [
      h('h2', '', c.title), h('p', '', c.tagline),
      h('div', 'pbar', '', [Object.assign(h('div', 'pfill'), { style: `width:${p}%` })]), h('small', '', `${p}% done`),
    ]);
    card.setAttribute('href', `#/course/${c.id}`);
    root.append(card);
  }
  const pg = h('a', 'card course play', '', [h('h2', '', '⌨ Playground'), h('p', '', 'Write Python or Rust and run it.')]);
  pg.setAttribute('href', '#/play');
  root.append(pg);
}

export function courseScreen(root: HTMLElement, id: string) {
  const c = courses.find((x) => x.id === id);
  if (!c) return void (location.hash = '#/');
  root.append(h('div', 'topbar', '', [btn('◀', 'icon', () => { location.hash = '#/'; }), h('div', 'title', c.title)]));
  c.stages.forEach((s, si) => {
    const box = h('div', 'card');
    box.append(h('h2', '', `${si + 1}. ${s.title}`), h('p', 'cap', s.goal));
    for (const l of s.lessons) {
      const a = h('a', 'lesson' + (progress.isDone(l.id) ? ' done' : ''), '', [h('span', 'tick', progress.isDone(l.id) ? '✔' : '○'), h('span', '', l.title), h('small', '', `${l.minutes} min`)]);
      a.setAttribute('href', `#/lesson/${c.id}/${l.id}`);
      box.append(a);
    }
    const cs = h('a', 'btn cheatbtn', '📋 Cheat sheet');
    cs.setAttribute('href', `#/cheat/${c.id}/${s.id}`);
    box.append(cs);
    root.append(box);
  });
}

export function playScreen(root: HTMLElement) {
  let lang: Lang = (localStorage.getItem('cc.pglang') as Lang) || 'python';
  const holder = h('div', 'ed tall');
  const slot = h('div');
  const sw = h('div', 'row');
  const defaults: Record<Lang, string> = { python: 'print("Hello, circuit!")\n', rust: 'fn main() {\n    println!("Hello, circuit!");\n}\n' };
  const draw = () => {
    localStorage.setItem('cc.pglang', lang);
    holder.replaceChildren(); slot.replaceChildren();
    const k = 'pg:' + lang;
    const ed = createEditor(holder, progress.getCode(k) ?? defaults[lang], lang, { onChange: () => progress.setCode(k, ed.get()) });
    const p = runPanel(lang, ed);
    slot.append(p.bar, p.out);
    sw.replaceChildren(...(['python', 'rust'] as Lang[]).map((l) => btn(l === 'python' ? 'Python' : 'Rust', l === lang ? 'primary' : '', () => { lang = l; draw(); })));
  };
  root.append(h('div', 'topbar', '', [btn('◀', 'icon', () => { location.hash = '#/'; }), h('div', 'title', 'Playground')]), sw, holder, slot);
  draw();
}
