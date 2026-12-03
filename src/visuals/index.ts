import type { Visual } from '../types';
import { runtime, type Builder } from './core';
import { jars } from './jars';
import { symbol } from './symbol';
import { flow } from './flow';
import { loop } from './loop';
import { boxes } from './boxes';
import { dict } from './dict';
import { machine } from './machine';
import { stackheap } from './stackheap';
import { ownership } from './ownership';
import { borrow } from './borrow';
import { tensor } from './tensor';
import { matmul } from './matmul';
import { graph } from './graph';
import { neuron } from './neuron';
import { circuit } from './circuit';
import { mountSvg } from './svg';

/** next() returns true if it advanced one step, false when there are no more steps. */
export interface VisualHandle { next(): boolean; reset(): void; dispose(): void }

const registry: Record<string, Builder> = { jars, symbol, flow, loop, boxes, dict, machine, stackheap, ownership, borrow, tensor, matmul, graph, neuron, circuit };

export function mountVisual(el: HTMLElement, visual: Visual): VisualHandle {
  if (typeof visual?.id === 'string' && visual.id.startsWith('d2-')) return mountSvg(el, visual);
  return runtime(el, registry[visual?.id], (visual?.params as Record<string, any>) || {}, visual?.caption || '');
}
