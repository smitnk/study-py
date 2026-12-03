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
