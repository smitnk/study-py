// Shared data contract. Content agents write data in this shape; app code renders it.

export type CourseId = 'python' | 'rust' | 'torch';
export type Lang = 'python' | 'rust';

/** Names of the Three.js visual widgets in src/visuals/. Content may only use these. */
export type VisualId =
  | 'jars'          // variables as labeled jars: params {vars:[{name,value,type}]}
  | 'symbol'        // one big 3D symbol badge spinning in: params {text}
  | 'flow'          // control flow: nodes and arrows, a ball travels the path: params {nodes:[{id,label,kind:'start'|'step'|'decision'|'end'}], edges:[{from,to,label?}], path:[ids]}
  | 'loop'          // loop as circular track, counter ticks: params {items:[string], varName}
  | 'boxes'         // list/tuple/array as row of boxes with indexes (and negative indexes), slicing highlight: params {items:[string], highlight?:[start,end], label?}
  | 'dict'          // key -> value drawers: params {pairs:[[k,v]]}
  | 'machine'       // function as machine: inputs drop in, output comes out: params {name, inputs:[string], output}
  | 'stackheap'     // memory: stack frames and heap blocks with pointers: params {stack:[{name,value,points?}], heap:[{id,value}]}
  | 'ownership'     // Rust move: value box travels from owner A to B, A greys out: params {from, to, value}
  | 'borrow'        // Rust borrows: owner holds box, readers get glass copies (&) or one red pen (&mut): params {owner, value, borrows:[{name,mut:boolean}]}
  | 'tensor'        // 3D grid of cubes for a tensor: params {shape:[number], values?:number[]}
  | 'matmul'        // animated A @ B row x column: params {a:number[][], b:number[][]}
  | 'graph'         // autograd computation graph, forward then backward gradients flow: params {nodes:[{id,label,value?,grad?}], edges:[[from,to]]}
  | 'neuron'        // layers of neurons with weights: params {layers:[number]}
  | 'circuit';      // EE analogy: battery, resistor, wire with current flow: params {label}

export interface Visual { id: VisualId; params: Record<string, unknown>; caption: string }

export interface SymbolCard {
  symbol: string;          // e.g. "=", "&mut"
  name: string;            // "assignment"
  simple: string;          // 4th-standard meaning, 1 sentence
  analogy: string;         // electrical engineering / real-world analogy
  example: string;         // 2-line example code
  mistake: string;         // common mistake
  collision?: string;      // what it means in the other language(s), if different
}

/** A lesson is a list of small steps shown one at a time (ABC -> word -> circuit). */
export type Step =
  | { kind: 'text'; title?: string; body: string }               // simple markdown-lite: **bold**, `code`, blank line = paragraph
  | { kind: 'symbol'; card: SymbolCard }
  | { kind: 'visual'; visual: Visual }
  | { kind: 'code'; code: string; explain: string[] }            // read-only code, explain[i] explains line i
  | { kind: 'quiz'; question: string; options: string[]; answer: number; why: string }
  | { kind: 'try'; task: string; starter: string; check: Check; hint: string; solution: string };

/** How to grade a "try" exercise: compare program stdout. */
export interface Check { expectOutput?: string; outputContains?: string[]; mustUse?: string[] }

export interface CheatRow { label: string; code: string; note: string }
export interface CheatGroup { group: string; rows: CheatRow[] }

export interface Lesson { id: string; title: string; minutes: number; steps: Step[] }
export interface Stage { id: string; title: string; goal: string; lessons: Lesson[]; cheatsheet: CheatGroup[] }
export interface Course { id: CourseId; title: string; lang: Lang; tagline: string; stages: Stage[] }
