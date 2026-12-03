import { mountVisual, type VisualHandle } from './index';
import type { Visual } from '../types';

const demos: Visual[] = [
  { id: 'jars', caption: 'Variables', params: { vars: [{ name: 'age', value: 21, type: 'int' }, { name: 'name', value: '"Sam"', type: 'str' }, { name: 'pi', value: 3.14, type: 'float' }, { name: 'ok', value: 'True', type: 'bool' }, { name: 'z', value: '1+2j', type: 'complex' }] } },
  { id: 'symbol', caption: 'Symbol', params: { text: '&mut' } },
  { id: 'flow', caption: 'Flow', params: { nodes: [{ id: 's', label: 'start', kind: 'start' }, { id: 'd', label: 'x > 5 ?', kind: 'decision' }, { id: 'a', label: 'print big', kind: 'step' }, { id: 'b', label: 'print small', kind: 'step' }, { id: 'e', label: 'end', kind: 'end' }], edges: [{ from: 's', to: 'd' }, { from: 'd', to: 'a', label: 'yes' }, { from: 'd', to: 'b', label: 'no' }, { from: 'a', to: 'e' }, { from: 'b', to: 'e' }], path: ['s', 'd', 'a', 'e'] } },
  { id: 'loop', caption: 'Loop', params: { items: ['apple', 'pear', 'fig', 'plum'], varName: 'fruit' } },
  { id: 'boxes', caption: 'List', params: { items: ['a', 'b', 'c', 'd', 'e', 'f'], highlight: [1, 4], label: 'letters' } },
  { id: 'dict', caption: 'Dict', params: { pairs: [['name', '"Sam"'], ['age', '21'], ['city', '"Pune"']] } },
  { id: 'machine', caption: 'Function', params: { name: 'add', inputs: ['2', '3'], output: '5' } },
  { id: 'stackheap', caption: 'Memory', params: { stack: [{ name: 'n', value: '5' }, { name: 's', value: '', points: 'h1' }], heap: [{ id: 'h1', value: '"hello"' }] } },
  { id: 'ownership', caption: 'Move', params: { from: 's1', to: 's2', value: '"hi"' } },
  { id: 'borrow', caption: 'Borrow', params: { owner: 's', value: '"hi"', borrows: [{ name: 'r1', mut: false }, { name: 'r2', mut: false }, { name: 'w', mut: true }] } },
  { id: 'tensor', caption: 'Tensor 2D', params: { shape: [2, 3] } },
  { id: 'tensor', caption: 'Tensor 3D', params: { shape: [2, 3, 4] } },
  { id: 'matmul', caption: 'Matmul', params: { a: [[1, 2], [3, 4]], b: [[5, 6], [7, 8]] } },
  { id: 'graph', caption: 'Autograd', params: { nodes: [{ id: 'a', label: 'a', value: 2, grad: 3 }, { id: 'b', label: 'b', value: 3, grad: 2 }, { id: 'c', label: 'a*b', value: 6, grad: 1 }], edges: [['a', 'c'], ['b', 'c']] } },
  { id: 'neuron', caption: 'Network', params: { layers: [3, 4, 2] } },
  { id: 'circuit', caption: 'Circuit', params: { label: 'Variable = a jar that holds a value' } },
  { id: 'jars', caption: 'Bad params', params: {} },
  { id: 'd2-code-trace', caption: 'Loop trace', params: { code: 'total = 0\nfor i in range(3):\n    total = total + i\n    print(total)\nprint("done")', steps: [
    { line: 1, vars: { total: '0' } }, { line: 2, vars: { total: '0', i: '0' } }, { line: 3, vars: { total: '0', i: '0' } }, { line: 4, vars: { total: '0', i: '0' }, out: '0' },
    { line: 2, vars: { total: '0', i: '1' } }, { line: 3, vars: { total: '1', i: '1' } }, { line: 4, vars: { total: '1', i: '1' }, out: '1' }, { line: 5, vars: { total: '1', i: '1' }, out: 'done' }] } },
  { id: 'd2-memory', caption: 'Python references', params: { frames: [{ name: 'globals', vars: [{ name: 'a', value: '', ref: 'h1' }, { name: 'b', value: '', ref: 'h1' }, { name: 'n', value: '5' }] }], heap: [{ id: 'h1', kind: 'list', items: ['1', '2', '3'] }] } },
  { id: 'd2-memory', caption: 'Rust stack and heap', params: { frames: [{ name: 'main', vars: [{ name: 's', value: '', ref: 'h1' }, { name: 'n', value: '7' }] }], heap: [{ id: 'h1', kind: 'String', items: ['h', 'e', 'l', 'l', 'o'] }] } },
  { id: 'd2-timeline', caption: 'Lifetimes', params: { events: [{ t: '1', label: 'let x', lane: 'x' }, { t: '2', label: 'let r = &x', lane: 'r' }, { t: '3', label: 'use r', lane: 'r' }, { t: '4', label: 'r ends', lane: 'r' }, { t: '5', label: '} x dropped', lane: 'x' }] } },
  { id: 'd2-wave', caption: 'Sine', params: { kind: 'sine' } },
  { id: 'd2-wave', caption: 'Square', params: { kind: 'square' } },
  { id: 'd2-wave', caption: 'Conv', params: { kind: 'conv', values: [0, 0, 1, 3, 3, 1, 0, 0], kernel: [1, 0, -1] } },
  { id: 'd2-pipeline', caption: 'Iterator chain', params: { item: '3', stages: [{ label: 'map', sub: 'x*2', out: '6' }, { label: 'filter', sub: 'x>4', out: '6' }, { label: 'sum', sub: '+', out: '6' }] } },
  { id: 'd2-pipeline', caption: 'Training step', params: { item: 'batch', stages: [{ label: 'forward' }, { label: 'loss' }, { label: 'backward' }, { label: 'step' }] } },
  { id: 'd2-compare', caption: 'Python vs Rust', params: { left: { title: 'Python', code: 'x = 5\nx = x + 1\ny = x\nprint(y)' }, right: { title: 'Rust', code: 'let mut x = 5;\nx = x + 1;\nlet y = x;\nprintln!("{}", y);' }, notes: ['Make a name', 'Change it', '!Python: y is the SAME object. Rust: y is a copy for integers', 'Print'] } },
  { id: 'd2-bits', caption: 'Register', params: { width: 8, value: 42, ops: [{ op: '|=', arg: 1 }, { op: '&=', arg: 0xF0 }, { op: '<<', arg: 2 }, { op: '!' }, { op: '+=', arg: 100 }] } },
  { id: 'd2-bits', caption: '32 bit', params: { width: 32, value: 0xA5, ops: [{ op: '<<', arg: 24 }, { op: '^=', arg: 0xFF }] } },
  { id: 'd2-tree', caption: 'Recursion', params: { root: { label: 'fib(3)', children: [{ label: 'fib(2)', children: [{ label: 'fib(1)' }, { label: 'fib(0)' }] }, { label: 'fib(1)' }] } } },
  { id: 'd2-tree', caption: 'Bad params', params: { root: 5 } },
  { id: 'd2-code-trace', caption: 'Bad params', params: {} },
  { id: 'd2-wave', caption: 'Bad params', params: { kind: 'zzz', values: 'x' } },
];
const app = document.getElementById('app')!;
const handles: VisualHandle[] = [];
const only = new URLSearchParams(location.search).get('i');
for (const [di, v] of demos.entries()) {
  if (only !== null && Number(only) !== di) continue;
  const s = document.createElement('section');
  s.innerHTML = `<h3>${v.id} - ${v.caption}</h3><div class="v"></div>`;
  const box = s.querySelector('.v') as HTMLElement;
  const next = document.createElement('button'); next.textContent = 'Next';
  const reset = document.createElement('button'); reset.textContent = 'Reset';
  s.append(next, reset); app.append(s);
  const h = mountVisual(box, v); handles.push(h);
  next.onclick = () => h.next(); reset.onclick = () => h.reset();
}
(window as any).__handles = handles;
