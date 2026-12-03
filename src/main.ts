import './style.css';
import { courses } from './content';
import { homeScreen, courseScreen, playScreen } from './app/screens';
import { lessonScreen } from './app/lesson';
import { cheatScreen } from './app/cheat';

const app = document.getElementById('app')!;
let leave: (() => void) | void;
let depth = 0;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function route() {
  leave?.(); leave = undefined;
  app.replaceChildren(); app.style.removeProperty('--col');
  const [, page, a, b] = location.hash.split('/');
  const c = courses.find((x) => x.id === a);
  if (page === 'course' && a) courseScreen(app, a);
  else if (page === 'lesson' && c) {
    const l = c.stages.flatMap((s) => s.lessons).find((x) => x.id === b);
    if (l) leave = lessonScreen(app, c, l); else location.hash = '#/';
  } else if (page === 'cheat' && c) {
    const s = c.stages.find((x) => x.id === b);
    if (s) leave = cheatScreen(app, c, s); else location.hash = '#/';
  } else if (page === 'play') playScreen(app);
  else homeScreen(app);
  scrollTo(0, 0);
  // slide in from the right when going deeper, from the left when going back
  const d = location.hash.split('/').length;
  if (!reduce.matches && app.animate) app.animate([{ opacity: 0, transform: `translateX(${d >= depth ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  depth = d;
}
addEventListener('hashchange', route);
route();
