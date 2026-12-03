import './style.css';
import { courses } from './content';
import { homeScreen, courseScreen, playScreen } from './app/screens';
import { lessonScreen } from './app/lesson';
import { cheatScreen } from './app/cheat';

const app = document.getElementById('app')!;
let leave: (() => void) | void;

function route() {
  leave?.(); leave = undefined;
  app.replaceChildren();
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
}
addEventListener('hashchange', route);
route();
