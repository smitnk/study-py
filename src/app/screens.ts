import { courses } from '../content';
import type { Lang } from '../types';
import { btn, h, progress } from './util';
import { icon, COURSE_COLOR } from './ui/icons';
import { circuitHeader, ring } from './ui/deco';
import { createEditor } from './editor';
import { runPanel } from './runpanel';

const pct = (ids: string[]) => (ids.length ? Math.round((ids.filter(progress.isDone).length / ids.length) * 100) : 0);

const link = (cls: string, href: string, kids: (Node | null)[]) => { const a = h('a', cls, '', kids); a.setAttribute('href', href); return a; };
const back = () => btn('', 'icon', () => { location.hash = '#/'; });
const bar = (title: string) => { const b = back(); b.append(icon('back', 22)); b.setAttribute('aria-label', 'Back'); return h('div', 'topbar', '', [b, h('div', 'title', title)]); };

export function homeScreen(root: HTMLElement) {
  const hero = h('div', 'hero', '', [circuitHeader(), h('h1', '', 'CodeCircuit Academy'), h('p', 'cap', 'Learn code like you read a circuit. Works offline.')]);
  root.append(hero);
  courses.forEach((c, i) => {
    const p = pct(c.stages.flatMap((s) => s.lessons.map((l) => l.id)));
    const col = COURSE_COLOR[c.id] ?? '#22d3ee';
    const card = link('card course rise', `#/course/${c.id}`, [
      ring(p, c.id, col),
      h('div', 'ctext', '', [h('h2', '', c.title), h('p', 'cap', c.tagline), h('small', 'pct', `${p}% done`)]),
      icon('next', 20, 'chev'),
    ]);
    card.style.setProperty('--col', col); card.style.setProperty('--d', `${120 + i * 70}ms`);
    root.append(card);
  });
  const pg = link('card course play rise', '#/play', [
    h('div', 'ring plain', '', [icon('play2', 30, 'emb')]),
    h('div', 'ctext', '', [h('h2', '', 'Playground'), h('p', 'cap', 'Write Python or Rust and run it.')]),
    icon('next', 20, 'chev'),
  ]);
  pg.style.setProperty('--col', '#22d3ee'); pg.style.setProperty('--d', `${120 + courses.length * 70}ms`);
  root.append(pg);
}

export function courseScreen(root: HTMLElement, id: string) {
  const c = courses.find((x) => x.id === id);
  if (!c) return void (location.hash = '#/');
  root.style.setProperty('--col', COURSE_COLOR[c.id] ?? '#22d3ee');
  root.append(bar(c.title));
  const all = c.stages.flatMap((s) => s.lessons);
  const cur = all.find((l) => !progress.isDone(l.id))?.id; // first not-done lesson = "current"
  let seenCur = false;
  c.stages.forEach((s, si) => {
    const box = h('div', 'card stage rise');
    box.style.setProperty('--d', `${si * 50}ms`);
    box.append(h('div', 'stagehead', '', [h('span', 'stagenum', String(si + 1)), h('h2', '', s.title)]), h('p', 'cap', s.goal));
    const path = h('div', 'path');
    for (const l of s.lessons) {
      const done = progress.isDone(l.id);
      const isCur = l.id === cur; if (isCur) seenCur = true;
      const st = done ? 'done' : isCur ? 'current' : seenCur ? 'locked' : '';
      const node = h('span', 'node'); node.append(icon(done ? 'check' : isCur ? 'bolt' : 'lock', 18));
      path.append(link('lesson ' + st, `#/lesson/${c.id}/${l.id}`, [node, h('span', 'ltitle', l.title), h('small', '', `${l.minutes} min`)]));
    }
    box.append(path, link('btn cheatbtn', `#/cheat/${c.id}/${s.id}`, [icon('sheet', 20), document.createTextNode(' Cheat sheet')]));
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
  root.append(bar('Playground'), sw, holder, slot);
  draw();
}
