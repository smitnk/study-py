// Small builders for the Rust course data. "~" in text becomes a backtick.
import type { Step, VisualId, Lesson, CheatGroup } from '../../types';

const b = (s: string) => s.replace(/~/g, '`');

export const text = (body: string, title?: string): Step => ({ kind: 'text', ...(title ? { title } : {}), body: b(body) });

export const sym = (symbol: string, name: string, simple: string, analogy: string, example: string, mistake: string, collision?: string): Step => ({
  kind: 'symbol',
  card: { symbol, name, simple: b(simple), analogy: b(analogy), example, mistake: b(mistake), ...(collision ? { collision: b(collision) } : {}) },
});

export const vis = (id: VisualId, params: Record<string, unknown>, caption: string): Step => ({ kind: 'visual', visual: { id, params, caption: b(caption) } });

// d2 code trace. rows: [line (1-based), full vars snapshot after the line, printed text]
export const tr = (src: string, rows: [number, Record<string, string>, string?][], caption: string): Step =>
  vis('d2-code-trace', { code: src, steps: rows.map(([line, vars, out]) => ({ line, vars, ...(out !== undefined ? { out } : {}) })) }, caption);

export const code = (src: string, explain: string[]): Step => ({ kind: 'code', code: src, explain: explain.map(b) });

export const quiz = (question: string, options: string[], answer: number, why: string): Step => ({
  kind: 'quiz', question: b(question), options: options.map(b), answer, why: b(why),
});

export const tri = (task: string, starter: string, expectOutput: string, hint: string, solution: string): Step => ({
  kind: 'try', task: b(task), starter, check: { expectOutput }, hint: b(hint), solution,
});

export const lesson = (id: string, title: string, minutes: number, steps: Step[]): Lesson => ({ id, title, minutes, steps });

export const cheat = (group: string, rows: [string, string, string][]): CheatGroup => ({
  group, rows: rows.map(([label, c, note]) => ({ label, code: c, note })),
});
