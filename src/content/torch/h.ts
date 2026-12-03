// Small builders so lesson data stays short. Output is plain Step / CheatGroup objects.
import type { Step, Check, VisualId, CheatGroup } from '../../types';

export const t = (body: string, title?: string): Step => (title ? { kind: 'text', title, body } : { kind: 'text', body });
export const sym = (symbol: string, name: string, simple: string, analogy: string, example: string, mistake: string, collision?: string): Step => ({
  kind: 'symbol',
  card: collision ? { symbol, name, simple, analogy, example, mistake, collision } : { symbol, name, simple, analogy, example, mistake },
});
export const vis = (id: VisualId, params: Record<string, unknown>, caption: string): Step => ({ kind: 'visual', visual: { id, params, caption } });
export const code = (src: string, explain: string[]): Step => ({ kind: 'code', code: src, explain });
export const quiz = (question: string, options: string[], answer: number, why: string): Step => ({ kind: 'quiz', question, options, answer, why });
export const tryIt = (task: string, starter: string, check: Check, hint: string, solution: string): Step => ({ kind: 'try', task, starter, check, hint, solution });
export const cs = (group: string, rows: [string, string, string][]): CheatGroup => ({
  group,
  rows: rows.map(([label, c, note]) => ({ label, code: c, note })),
});
