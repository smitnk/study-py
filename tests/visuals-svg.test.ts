import { describe, it, expect } from 'vitest';
import { normTrace, traceCaption, appendOut, normMemory, memorySteps, normTimeline, normWave, convValid, normPipeline, normCompare, normBits, applyOp, maskBits, hex, normTree } from '../src/visuals/svg/norm';

describe('d2 normalizers never throw on odd params', () => {
  const odd: any[] = [undefined, null, 5, 'x', [], {}, { steps: 'x', frames: 3, events: {}, stages: 7, root: 5, left: 1 }];
  it('all survive', () => {
    for (const o of odd) {
      expect(() => { normTrace(o); normMemory(o); memorySteps(normMemory(o), o?.steps); normTimeline(o); normWave(o); normPipeline(o); normCompare(o); normBits(o); normTree(o); }).not.toThrow();
    }
  });
});
describe('code trace', () => {
  it('builds default steps and clamps lines', () => {
    expect(normTrace({ code: 'a=1\n\nb=2\n' }).steps.map((s) => s.line)).toEqual([1, 3]);
    expect(normTrace({ code: 'a=1', steps: [{ line: 99, vars: { a: 1 } }] }).steps[0]).toEqual({ line: 1, vars: { a: '1' }, out: '' });
  });
  it('caption shows changed vars', () => {
    const t = normTrace({ code: 'x = 1', steps: [{ line: 1, vars: { x: '1' } }] });
    expect(traceCaption(t.lines, t.steps[0], {})).toBe('Line 1: x = 1  →  x = 1');
    expect(appendOut(['a'], 'b\nc\n')).toEqual(['a', 'b', 'c']);
  });
});
describe('memory', () => {
  it('detects aliasing', () => {
    const m = normMemory({ frames: [{ name: 's', vars: [{ name: 'a', value: '', ref: 'h' }, { name: 'b', value: '', ref: 'h' }, { name: 'c', value: '1', ref: 'nope' }] }], heap: [{ id: 'h', kind: 'list', items: [1, 2] }] });
    const s = memorySteps(m, ['custom']);
    expect(s.map((x) => x.alias)).toEqual([false, true, false]);
    expect(s[0].text).toBe('custom');
    expect(s[1].text).toContain('SAME');
    expect(m.frames[0].vars[2].ref).toBeUndefined();
  });
});
describe('timeline', () => {
  it('assigns roles per lane', () => {
    const t = normTimeline({ events: [{ t: '1', label: 'a', lane: 'x' }, { t: '2', label: 'b', lane: 'y' }, { t: '3', label: 'c', lane: 'x' }, { t: 3, label: 'd', lane: 'y' }] });
    expect(t.events.map((e) => e.role)).toEqual(['start', 'start', 'end', 'end']);
    expect(t.ticks).toEqual(['1', '2', '3']);
  });
});
describe('wave', () => {
  it('conv valid', () => { expect(convValid([1, 2, 3, 4], [1, 0, -1])).toEqual([-2, -2]); });
  it('defaults', () => { expect(normWave({ kind: 'sine' }).values.length).toBe(12); expect(normWave({ kind: 'conv' }).kernel.length).toBe(3); expect(normWave({ kind: 'zz' }).kind).toBe('sine'); });
});
describe('pipeline/compare/tree', () => {
  it('pipeline caps stages', () => { expect(normPipeline({ stages: Array(9).fill('a'), item: 1 }).stages.length).toBe(6); });
  it('compare notes and warn', () => {
    const c = normCompare({ left: { title: 'A', code: 'a\n\nb' }, right: { title: 'B', code: 'x\ny' }, notes: ['n1', '!careful'] });
    expect(c.steps).toEqual([{ l: 0, r: 0, note: 'n1', warn: false }, { l: 2, r: 1, note: 'careful', warn: true }]);
  });
  it('tree layout', () => {
    const t = normTree({ root: { label: 'r', children: [{ label: 'a' }, { label: 'b', children: [{ label: 'c' }] }] } });
    expect(t.nodes.map((n) => n.label)).toEqual(['r', 'a', 'b', 'c']);
    expect(t.leaves).toBe(2); expect(t.nodes[0].x).toBe(0.5); expect(t.maxDepth).toBe(2);
  });
});
describe('bits', () => {
  it('ops', () => {
    expect(applyOp(8, 0b1010, '|=', 1).value).toBe(11);
    expect(applyOp(8, 200, '+=', 100)).toEqual({ value: 44, lost: true });
    expect(applyOp(8, 0x81, '<<', 1)).toEqual({ value: 2, lost: true });
    expect(applyOp(8, 0x81, '>>', 1)).toEqual({ value: 0x40, lost: true });
    expect(applyOp(8, 0, '!', 0).value).toBe(255);
    expect(applyOp(32, 0xA5, '<<', 24).value).toBe(0xA5000000);
    expect(applyOp(8, 1, '-=', 2).value).toBe(255);
  });
  it('normalize + mask + hex', () => {
    const b = normBits({ width: 7, value: -1, ops: [{ op: 'zz' }, { op: '|=', arg: 300 }] });
    expect(b).toEqual({ width: 8, value: 255, ops: [{ op: '|=', arg: 44 }] });
    expect(maskBits('&=', 0xF0, 8)).toEqual([0, 1, 2, 3]);
    expect(hex(10, 8)).toBe('0x0A');
  });
});
