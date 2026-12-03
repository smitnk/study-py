import type { Course, Lesson, Step, Lang } from '../types';
import { mountVisual, type VisualHandle } from '../visuals';
import { btn, ibtn, h, md, progress } from './util';
import { icon } from './ui/icons';
import { burst, svg } from './ui/deco';
import { createEditor } from './editor';
import { grade, runPanel } from './runpanel';

type Ctx = { lang: Lang; lessonId: string; onPass: () => void };

/** "LED lit" moment + spark burst. */
function celebrate(host: HTMLElement) {
  if (host.querySelector('.led')) return;
  const led = svg('<circle class="glow" cx="20" cy="20" r="16"/><circle class="body" cx="20" cy="20" r="9"/><path class="shine" d="M15 18a6 6 0 0 1 4-4"/>', 'led', '0 0 40 40');
  host.prepend(led); burst(host);
}

function renderStep(s: Step, ctx: Ctx, cleanup: (() => void)[]): HTMLElement {
  const card = h('div', 'card step');
  switch (s.kind) {
    case 'text':
      if (s.title) card.append(h('h2', '', s.title));
      card.append(md(s.body));
      break;
    case 'symbol': {
      const c = s.card;
      card.classList.add('symcard');
      card.append(h('div', 'bigsym', c.symbol), h('h2', '', c.name));
      const sec = (t: string, b: string, cls = '') => card.append(h('div', 'sec ' + cls, '', [h('h4', '', t), md(b)]));
      sec('Simple meaning', c.simple); sec('Circuit analogy', c.analogy);
      card.append(h('div', 'sec', '', [h('h4', '', 'Example'), h('pre', 'term', c.example)]));
      sec('Common mistake', c.mistake);
      if (c.collision) { sec('Collision alert', c.collision, 'alert'); card.lastElementChild!.firstElementChild!.prepend(icon('alert', 16)); }
      break;
    }
    case 'visual': {
      const box = h('div', 'vis');
      card.append(box, h('p', 'cap', s.visual.caption));
      let handle: VisualHandle | null = null;
      // mount after attach so the container has a size
      requestAnimationFrame(() => { handle = mountVisual(box, s.visual); });
      cleanup.push(() => handle?.dispose());
      card.append(h('div', 'row', '', [ibtn('play', 'Next step', 'primary', () => handle?.next()), ibtn('replay', 'Replay', '', () => handle?.reset())]));
      break;
    }
    case 'code': {
      const note = h('div', 'note', 'Tap a line to see what it does.');
      const holder = h('div', 'ed');
      card.append(holder, note);
      createEditor(holder, s.code, ctx.lang, { readOnly: true, onLine: (i) => { note.textContent = s.explain[i] ?? '(no note for this line)'; } });
      break;
    }
    case 'quiz': {
      card.append(h('h3', '', s.question));
      const res = h('div', 'note');
      let answered = false;
      s.options.forEach((o, i) => {
        const b = btn(o, 'opt', () => {
          if (answered && i !== s.answer) { /* allow retry */ }
          const ok = i === s.answer;
          b.classList.remove('wrong'); void b.offsetWidth; // restart shake
          b.classList.add(ok ? 'right' : 'wrong');
          if (ok) b.append(svg('<path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/>', 'tick-draw'));
          res.textContent = ok ? 'Right! ' + s.why : 'Not this one. Try another.';
          res.className = 'note ' + (ok ? 'ok' : 'no');
          answered = answered || ok;
        });
        card.append(b);
      });
      card.append(res);
      break;
    }
    case 'try': {
      const key = `${ctx.lessonId}:${s.task.slice(0, 40)}`;
      card.append(md(s.task));
      const holder = h('div', 'ed');
      const ed = createEditor(holder, progress.getCode(key) ?? s.starter, ctx.lang, { onChange: () => progress.setCode(key, ed.get()) });
      const verdict = h('div', 'verdict');
      const panel = runPanel(ctx.lang, ed, (stdout, ok) => {
        if (!ok) { verdict.textContent = ''; return; }
        const pass = grade(s.check, stdout, ed.get());
        verdict.className = 'verdict ' + (pass ? 'pass' : 'fail');
        verdict.textContent = pass ? 'Correct! Lesson complete.' : 'Not yet. Read the task again, or tap Hint.';
        if (pass) { ctx.onPass(); celebrate(verdict); }
      });
      const hint = h('div', 'note hidden', 'Hint: ' + s.hint);
      const sol = h('pre', 'term hidden', s.solution);
      const tools = h('div', 'row', '', [
        ibtn('hint', 'Hint', '', () => hint.classList.toggle('hidden')),
        ibtn('eye', 'Solution', '', () => sol.classList.toggle('hidden')),
        ibtn('replay', 'Reset', '', () => ed.set(s.starter)),
      ]);
      card.append(holder, panel.bar, panel.out, verdict, tools, hint, sol);
      break;
    }
  }
  return card;
}

export function lessonScreen(root: HTMLElement, course: Course, lesson: Lesson): () => void {
  let i = 0;
  let cleanup: (() => void)[] = [];
  const hasTry = lesson.steps.some((s) => s.kind === 'try');
  const bar = h('div', 'wire', '', [h('div', 'wfill', '', [h('span', 'electron')])]);
  const body = h('div');
  const back = ibtn('back', 'Back', '', () => { i--; dir = -1; draw(); });
  const next = ibtn('next', 'Next', 'primary', () => { i++; draw(); }, true);
  let dir = 1;
  root.append(
    h('div', 'topbar', '', [ibtn('close', '', 'icon', () => { location.hash = `#/course/${course.id}`; }), h('div', 'title', lesson.title)]),
    bar, body, h('div', 'navbar', '', [back, next]),
  );
  const ctx: Ctx = { lang: course.lang, lessonId: lesson.id, onPass: () => progress.markDone(lesson.id) };
  function draw() {
    cleanup.forEach((f) => f()); cleanup = [];
    const card = renderStep(lesson.steps[i], ctx, cleanup);
    card.classList.add(dir < 0 ? 'enter-rev' : 'enter'); dir = 1;
    body.replaceChildren(card);
    (bar.firstChild as HTMLElement).style.setProperty('--w', `${((i + 1) / lesson.steps.length) * 100}%`);
    back.disabled = i === 0;
    const last = i === lesson.steps.length - 1;
    next.replaceChildren(h('span', '', last ? (hasTry ? 'Done' : 'Finish') : 'Next'), icon(last ? 'check' : 'next', 20));
    next.onclick = () => {
      if (!last) { i++; draw(); return; }
      if (!hasTry) {
        progress.markDone(lesson.id);
        const done = h('div', 'card step done-card enter', '', [h('h2', '', 'Lesson complete!'), h('p', 'cap', 'Another LED lit on your board.')]);
        body.replaceChildren(done); celebrate(done); next.onclick = () => { location.hash = `#/course/${course.id}`; };
        next.replaceChildren(h('span', '', 'Back to map'), icon('next', 20)); return;
      }
      location.hash = `#/course/${course.id}`;
    };
    scrollTo(0, 0);
  }
  draw();
  return () => cleanup.forEach((f) => f());
}
