export interface PyError { type: string; line: number; message: string; simple: string }
export interface PyResult { stdout: string; stderr: string; error?: PyError }

let worker: Worker | null = null;
let ready = false;
let cancel: ((r: PyResult) => void) | null = null;
export const pyStatus = { onLoading: (_loading: boolean) => {} };

const base = () => new URL('./', document.baseURI).href;

function spawn() {
  ready = false;
  worker = new Worker(new URL('./python.worker.ts', import.meta.url), { type: 'module' });
  return worker;
}

export function stopPython() {
  worker?.terminate(); worker = null; ready = false;
  cancel?.({ stdout: '', stderr: '', error: { type: 'Stopped', line: 0, message: 'Stopped', simple: 'The program was stopped.' } });
  cancel = null; pyStatus.onLoading(false);
}

const SIMPLE: Record<string, (m: string) => string> = {
  NameError: (m) => `Python does not know the name ${m.match(/'(.+?)'/)?.[1] ?? ''}. Did you spell it right? Did you make it with = before using it?`,
  SyntaxError: () => 'Python cannot read this line. Check brackets ( ), quotes " " and the colon : at the end of if/for/def.',
  IndentationError: () => 'The spaces at the start of the line are wrong. Lines inside if/for/def need the same number of spaces.',
  TypeError: () => 'You mixed two different kinds of things, like a number and text. Or you gave a function the wrong number of inputs.',
  ZeroDivisionError: () => 'You divided by zero. Like a resistor of 0 ohm in the formula. Change the number.',
  IndexError: () => 'That position is not in the list. Counting starts at 0, and the last item is len(list) - 1.',
  KeyError: (m) => `The dictionary has no key ${m}. Check the spelling of the key.`,
  ValueError: () => 'The value has the right kind but a wrong content. Example: int("abc").',
  AttributeError: () => 'This thing does not have that method or name. Check the spelling after the dot.',
  ModuleNotFoundError: (m) => `${m} Offline modules here: numpy, micrograd, math, random, and the standard library.`,
};

function parse(tb: string): PyError {
  const lines = tb.trim().split('\n');
  const last = lines[lines.length - 1] ?? tb;
  const mt = last.match(/^(\w+(?:Error|Exception|Interrupt)?)\s*:?\s*(.*)$/);
  const type = mt?.[1] ?? 'Error';
  const message = mt?.[2] ?? last;
  const ln = [...tb.matchAll(/File "<exec>", line (\d+)/g)].pop();
  const line = ln ? +ln[1] : 0;
  const simple = (SIMPLE[type] ?? (() => 'Something went wrong. Read the message above.'))(message);
  return { type, line, message, simple };
}

export function runPython(code: string): Promise<PyResult> {
  return new Promise((resolve) => {
    const w = worker ?? spawn();
    if (!ready) pyStatus.onLoading(true);
    const id = Math.random();
    const timer = setTimeout(() => {
      stopPython();
    }, 10000 + (ready ? 0 : 30000)); // first run also loads Python
    const done = (r: PyResult) => { clearTimeout(timer); cancel = null; pyStatus.onLoading(false); resolve(r); };
    cancel = done;
    w.onmessage = (e) => {
      if (e.data.type === 'ready') { ready = true; pyStatus.onLoading(false); return; }
      if (e.data.id !== id) return;
      const { stdout, stderr, traceback } = e.data;
      done({ stdout, stderr, error: traceback ? parse(traceback) : undefined });
    };
    w.onerror = (ev) => done({ stdout: '', stderr: '', error: { type: 'LoadError', line: 0, message: String(ev.message), simple: 'Python could not start.' } });
    w.postMessage({ id, code, base: base() });
  });
}
