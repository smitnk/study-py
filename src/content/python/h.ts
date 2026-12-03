// Small builders so lesson data stays short. Output matches src/types.ts exactly.
import type { Step, Check, VisualId, Lesson, CheatGroup } from '../../types';

export const T = (body: string, title?: string): Step => (title ? { kind: 'text', title, body } : { kind: 'text', body });
export const S = (symbol: string, name: string, simple: string, analogy: string, example: string, mistake: string, collision?: string): Step => ({
  kind: 'symbol',
  card: collision ? { symbol, name, simple, analogy, example, mistake, collision } : { symbol, name, simple, analogy, example, mistake },
});
export const V = (id: VisualId, params: Record<string, unknown>, caption: string): Step => ({ kind: 'visual', visual: { id, params, caption } });
export const C = (code: string, explain: string[]): Step => ({ kind: 'code', code, explain });
export const Q = (question: string, options: string[], answer: number, why: string): Step => ({ kind: 'quiz', question, options, answer, why });
export const TRY = (task: string, starter: string, check: Check, hint: string, solution: string): Step => ({ kind: 'try', task, starter, check, hint, solution });
export const L = (id: string, title: string, minutes: number, steps: Step[]): Lesson => ({ id, title, minutes, steps });
export const CH = (group: string, rows: [string, string, string][]): CheatGroup => ({ group, rows: rows.map(([label, code, note]) => ({ label, code, note })) });
