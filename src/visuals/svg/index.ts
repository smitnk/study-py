import type { Visual } from '../../types';
import type { VisualHandle } from '../index';
import { svgRuntime, type SBuilder } from './kit';
import { codeTrace } from './codetrace';
import { memory } from './memory';
import { timeline } from './timeline';
import { wave } from './wave';
import { pipeline } from './pipeline';
import { compare } from './compare';
import { bits } from './bits';
import { tree } from './tree';

const registry: Record<string, SBuilder> = {
  'd2-code-trace': codeTrace, 'd2-memory': memory, 'd2-timeline': timeline, 'd2-wave': wave,
  'd2-pipeline': pipeline, 'd2-compare': compare, 'd2-bits': bits, 'd2-tree': tree,
};

export function mountSvg(el: HTMLElement, visual: Visual): VisualHandle {
  return svgRuntime(el, registry[visual?.id], (visual?.params as Record<string, any>) || {}, visual?.caption || '');
}
