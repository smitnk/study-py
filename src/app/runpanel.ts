import type { Lang, Check } from '../types';
import { btn, ibtn, h } from './util';
import type { Ed } from './editor';
import { runPython, stopPython, pyStatus } from '../runners/python';
import { runRustOffline, runRustOnline } from '../runners/rust';

/** Run buttons + output terminal for an editor. onResult gets stdout + whether run had no error. */
export function runPanel(lang: Lang, ed: Ed, onResult?: (stdout: string, ok: boolean) => void) {
  const out = h('pre', 'term', 'Press Run to see output here.');
  const bar = h('div', 'row');
  let busy = false;
  const show = (stdout: string, errText: string, ok: boolean) => {
    out.className = 'term' + (ok ? '' : ' bad');
    out.textContent = (stdout + errText).trimEnd() || '(no output)';
    onResult?.(stdout, ok);
  };
  const guard = async (f: () => Promise<void>) => { if (busy) return; busy = true; ed.mark(0); try { await f(); } finally { busy = false; } };
  const fail = (line: number, head: string, simple: string, stdout: string) => {
    if (line) ed.mark(line);
    show(stdout, `\n${head}${line ? ` (line ${line})` : ''}\n${simple}`, false);
  };

  if (lang === 'python') {
    pyStatus.onLoading = (l) => { if (l) { out.className = 'term'; out.textContent = 'Loading Python… (first time ~5 s)'; } };
    bar.append(
      ibtn('play', 'Run', 'primary', () => guard(async () => {
        out.textContent = 'Running…';
        const r = await runPython(ed.get());
        if (r.error) fail(r.error.line, `${r.error.type}: ${r.error.message}`, r.error.simple, r.stdout + r.stderr);
        else show(r.stdout, r.stderr, true);
      })),
      ibtn('stop', 'Stop', '', () => { stopPython(); busy = false; }),
    );
  } else {
    const online = btn('Run real Rust (online)', '', () => guard(async () => {
      out.textContent = 'Asking play.rust-lang.org…';
      const r = await runRustOnline(ed.get());
      const m = r.stderr.match(/-->\s*src\/main\.rs:(\d+)/);
      if (!r.ok) fail(m ? +m[1] : 0, 'Rust says:', r.stderr, r.stdout); else show(r.stdout, '', true);
    }));
    const mini = btn('Run (offline mini)', 'primary', () => guard(async () => {
      online.classList.remove('glow');
      const r = runRustOffline(ed.get());
      if (!r.error) return show(r.stdout, '', true);
      if (r.error.unsupported) online.classList.add('glow');
      fail(r.error.line, `${r.error.code}: ${r.error.message}`, r.error.simple, r.stdout);
    }));
    bar.append(mini, online);
  }
  return { bar, out };
}

const norm = (s: string) => s.replace(/\r\n/g, '\n').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').trim();
export function grade(c: Check, stdout: string, code: string): boolean {
  if (c.expectOutput !== undefined && norm(stdout) !== norm(c.expectOutput)) return false;
  if (c.outputContains && !c.outputContains.every((s) => stdout.includes(s))) return false;
  if (c.mustUse && !c.mustUse.every((s) => code.includes(s))) return false;
  return true;
}
