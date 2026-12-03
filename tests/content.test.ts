import { describe, it, expect } from 'vitest';
import { courses } from '../src/content';
import { runRust } from '../src/rust-mini';
import type { Course, Lesson, Step, Stage } from '../src/types';

const VISUAL_IDS = [
  'd2-code-trace', 'd2-memory', 'd2-timeline', 'd2-wave', 'd2-pipeline', 'd2-compare', 'd2-bits', 'd2-tree',
  'jars', 'symbol', 'flow', 'loop', 'boxes', 'dict', 'machine', 'stackheap', 'ownership',
  'borrow', 'tensor', 'matmul', 'graph', 'neuron', 'circuit',
];

interface LessonCase { courseId: string; stageId: string; lesson: Lesson }
interface StageCase { courseId: string; stage: Stage }

const lessonCases: LessonCase[] = courses.flatMap((c: Course) =>
  c.stages.flatMap((s: Stage) => s.lessons.map((lesson) => ({ courseId: c.id, stageId: s.id, lesson }))),
);
const stageCases: StageCase[] = courses.flatMap((c: Course) => c.stages.map((stage) => ({ courseId: c.id, stage })));

describe('content: lesson ids', () => {
  it('lesson ids are unique across the whole app', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const { lesson, courseId, stageId } of lessonCases) {
      const where = `${courseId}/${stageId}`;
      if (seen.has(lesson.id)) dupes.push(`${lesson.id} (${seen.get(lesson.id)} and ${where})`);
      else seen.set(lesson.id, where);
    }
    expect(dupes).toEqual([]);
  });
});

describe('content: visual steps', () => {
  it.each(lessonCases.map((c) => [c.lesson.id, c.lesson] as const))('%s uses only known visual ids', (_id, lesson) => {
    const steps = lesson.steps.filter((s): s is Extract<Step, { kind: 'visual' }> => s.kind === 'visual');
    for (const s of steps) expect(VISUAL_IDS, `lesson ${lesson.id}`).toContain(s.visual.id);
  });
});

describe('content: quiz steps', () => {
  it.each(lessonCases.map((c) => [c.lesson.id, c.lesson] as const))('%s has valid quiz answers', (_id, lesson) => {
    for (const s of lesson.steps) {
      if (s.kind !== 'quiz') continue;
      expect(Number.isInteger(s.answer), `lesson ${lesson.id} answer`).toBe(true);
      expect(s.answer, `lesson ${lesson.id} answer index`).toBeGreaterThanOrEqual(0);
      expect(s.answer, `lesson ${lesson.id} answer index`).toBeLessThan(s.options.length);
    }
  });
});

describe('content: code steps', () => {
  it.each(lessonCases.map((c) => [c.lesson.id, c.lesson] as const))('%s has one explain line per code line', (_id, lesson) => {
    for (const s of lesson.steps) {
      if (s.kind !== 'code') continue;
      const lines = s.code.trimEnd().split('\n').length;
      expect(s.explain.length, `lesson ${lesson.id} explain vs code lines`).toBe(lines);
    }
  });
});

describe('content: lesson endings', () => {
  it.each(lessonCases.map((c) => [c.lesson.id, c.lesson] as const))('%s ends with a try step', (_id, lesson) => {
    expect(lesson.steps.length, `lesson ${lesson.id} has steps`).toBeGreaterThan(0);
    expect(lesson.steps[lesson.steps.length - 1].kind, `lesson ${lesson.id} last step`).toBe('try');
  });
});

describe('content: cheatsheets', () => {
  it.each(stageCases.map((c) => [`${c.courseId}/${c.stage.id}`, c.stage] as const))('%s has a complete cheatsheet', (_id, stage) => {
    expect(stage.cheatsheet.length, `stage ${stage.id} cheatsheet`).toBeGreaterThan(0);
    for (const group of stage.cheatsheet) {
      for (const row of group.rows) {
        for (const field of ['label', 'code', 'note'] as const) {
          expect(typeof row[field], `stage ${stage.id} row "${row.label}" ${field}`).toBe('string');
          expect(row[field].length, `stage ${stage.id} row "${row.label}" ${field}`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('content: rust try steps run correctly', () => {
  const rustTries = lessonCases
    .filter((c) => c.courseId === 'rust')
    .flatMap((c) =>
      c.lesson.steps
        .filter((s): s is Extract<Step, { kind: 'try' }> => s.kind === 'try' && !s.task.includes('Run real Rust'))
        .map((s, i) => ({ lessonId: c.lesson.id, index: i, step: s })),
    );

  it('there is at least one rust try step to check', () => {
    expect(rustTries.length).toBeGreaterThan(0);
  });

  it.each(rustTries.map((t) => [`${t.lessonId} try#${t.index}`, t] as const))('%s solution runs', (_name, t) => {
    const r = runRust(t.step.solution);
    expect(r.error, `lesson ${t.lessonId} solution error`).toBeUndefined();
    if (t.step.check.expectOutput !== undefined) {
      expect(r.stdout.trimEnd(), `lesson ${t.lessonId} stdout`).toBe(t.step.check.expectOutput.trimEnd());
    }
  });
});
