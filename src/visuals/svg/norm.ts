// Pure, DOM-free param normalizers and step builders for the d2-* diagrams (unit tested).
export const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
export const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
export const str = (v: unknown, d = ''): string => (v == null ? d : typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v));
export const num = (v: unknown, d = 0): number => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return typeof n === 'number' && isFinite(n) ? n : d; };
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const fmtN = (n: number): string => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

// ---------- code trace ----------
export interface TraceStep { line: number; vars: Record<string, string>; out: string }
export function normTrace(p: Record<string, any>): { lines: string[]; steps: TraceStep[] } {
  let lines = str(p?.code).replace(/\r/g, '').split('\n').slice(0, 60);
  while (lines.length > 1 && lines[lines.length - 1].trim() === '') lines.pop();
  if (!lines.length) lines = [''];
  const steps: TraceStep[] = arr(p?.steps).filter(isObj).slice(0, 80).map((s) => {
    const vars: Record<string, string> = {};
    if (isObj(s.vars)) for (const k of Object.keys(s.vars).slice(0, 12)) vars[k] = str(s.vars[k]);
    return { line: clamp(Math.round(num(s.line, 1)), 1, lines.length), vars, out: s.out == null ? '' : str(s.out) };
  });
  if (!steps.length) lines.forEach((l, i) => { if (l.trim()) steps.push({ line: i + 1, vars: {}, out: '' }); });
  return { lines, steps };
}
export function traceChanged(prev: Record<string, string>, cur: Record<string, string>): string[] {
  return Object.keys(cur).filter((k) => prev[k] !== cur[k]);
}
export function traceCaption(lines: string[], s: TraceStep, prev: Record<string, string>): string {
  const ch = traceChanged(prev, s.vars).slice(0, 3).map((k) => `${k} = ${s.vars[k]}`);
  return `Line ${s.line}: ${(lines[s.line - 1] || '').trim()}${ch.length ? '  →  ' + ch.join(', ') : ''}`;
}
/** Append printed text to console lines (out may contain newlines; a step always ends its line). */
export function appendOut(outLines: string[], out: string): string[] {
  if (!out) return outLines;
  return outLines.concat(out.replace(/\n$/, '').split('\n'));
}

// ---------- memory ----------
export const HEAP_KINDS = ['list', 'dict', 'str', 'obj', 'String', 'Vec', 'Box'] as const;
export interface MemVar { name: string; value: string; ref?: string }
export interface MemFrame { name: string; vars: MemVar[] }
export interface HeapObj { id: string; kind: string; items: string[] }
export function normMemory(p: Record<string, any>): { frames: MemFrame[]; heap: HeapObj[] } {
  const heap: HeapObj[] = arr(p?.heap).filter(isObj).slice(0, 5).map((o, i) => ({
    id: str(o.id, `h${i + 1}`), kind: (HEAP_KINDS as readonly string[]).includes(o.kind) ? o.kind : 'obj', items: arr(o.items).slice(0, 8).map((x) => str(x)),
  }));
  const ids = new Set(heap.map((o) => o.id));
  const frames: MemFrame[] = arr(p?.frames).filter(isObj).slice(0, 3).map((f, i) => ({
    name: str(f.name, i === 0 ? 'stack' : `frame ${i}`),
    vars: arr(f.vars).filter(isObj).slice(0, 8).map((v) => ({ name: str(v.name, '?'), value: str(v.value), ref: v.ref != null && ids.has(str(v.ref)) ? str(v.ref) : undefined })),
  }));
  return { frames, heap };
}
export interface MemStep { f: number; v: number; text: string; newHeap: number; alias: boolean }
export function memorySteps(m: { frames: MemFrame[]; heap: HeapObj[] }, custom: unknown): MemStep[] {
  const seen = new Map<string, string>(); // heap id -> first var that pointed at it
  const out: MemStep[] = [];
  const cs = arr(custom).map((x) => str(x));
  m.frames.forEach((f, fi) => f.vars.forEach((v, vi) => {
    let text: string, newHeap = -1, alias = false;
    if (v.ref) {
      const o = m.heap.find((x) => x.id === v.ref)!;
      if (seen.has(v.ref)) { alias = true; text = `${v.name} points to the SAME ${o.kind} as ${seen.get(v.ref)}`; }
      else { seen.set(v.ref, v.name); newHeap = m.heap.indexOf(o); text = `${v.name} is a name. It points to a ${o.kind} in the heap`; }
    } else text = `${v.name} holds the value ${v.value}`;
    out.push({ f: fi, v: vi, text: cs[out.length] || text, newHeap, alias });
  }));
  return out;
}

// ---------- timeline ----------
export interface TlEvent { t: string; label: string; lane: number; tick: number; role: 'start' | 'mid' | 'end' | 'point' }
export function normTimeline(p: Record<string, any>): { ticks: string[]; lanes: string[]; events: TlEvent[] } {
  const raw = arr(p?.events).filter(isObj).slice(0, 24).map((e, i) => ({ t: str(e.t, String(i)), label: str(e.label), lane: e.lane == null ? '' : str(e.lane) }));
  const ticks: string[] = [], lanes: string[] = [];
  for (const e of raw) { if (!ticks.includes(e.t)) ticks.push(e.t); if (!lanes.includes(e.lane)) lanes.push(e.lane); }
  const events: TlEvent[] = raw.map((e) => {
    const same = raw.filter((x) => x.lane === e.lane), k = same.indexOf(e);
    const role = same.length === 1 ? 'point' : k === 0 ? 'start' : k === same.length - 1 ? 'end' : 'mid';
    return { t: e.t, label: e.label, lane: lanes.indexOf(e.lane), tick: ticks.indexOf(e.t), role };
  });
  return { ticks, lanes, events };
}

// ---------- wave ----------
export type WaveKind = 'sine' | 'square' | 'samples' | 'conv';
export function normWave(p: Record<string, any>): { kind: WaveKind; values: number[]; kernel: number[] } {
  const kind: WaveKind = (['sine', 'square', 'samples', 'conv'] as string[]).includes(p?.kind) ? p.kind : 'sine';
  const nums = (v: unknown, max: number) => arr(v).slice(0, max).map((x) => num(x, 0));
  let values = nums(p?.values, 16), kernel = nums(p?.kernel, 5);
  const N = 12;
  if (kind === 'sine' && !values.length) values = Array.from({ length: N }, (_, i) => Math.round(Math.sin((i / N) * 2 * Math.PI) * 100) / 100);
  if (kind === 'square' && !values.length) values = Array.from({ length: N }, (_, i) => (i < N / 2 ? 1 : -1));
  if (kind === 'samples' && !values.length) values = [0, 1, 3, 2, -1, 0];
  if (kind === 'conv') { if (!values.length) values = [0, 0, 1, 2, 3, 2, 1, 0, 0]; if (!kernel.length) kernel = [1, 0, -1]; if (kernel.length > values.length) kernel = kernel.slice(0, values.length); }
  return { kind, values, kernel };
}
/** "valid" convolution (correlation, like conv in deep learning). */
export function convTerms(x: number[], k: number[], i: number): number[] { return k.map((w, j) => (x[i + j] ?? 0) * w); }
export function convValid(x: number[], k: number[]): number[] {
  const n = x.length - k.length + 1; const y: number[] = [];
  for (let i = 0; i < n; i++) y.push(convTerms(x, k, i).reduce((a, b) => a + b, 0));
  return y;
}

// ---------- pipeline ----------
export interface PStage { label: string; sub: string; out: string }
export function normPipeline(p: Record<string, any>): { stages: PStage[]; item: string } {
  const stages = arr(p?.stages).slice(0, 6).map((s) => (isObj(s) ? { label: str(s.label, '?'), sub: str(s.sub), out: str(s.out) } : { label: str(s, '?'), sub: '', out: '' }));
  return { stages, item: str(p?.item, 'x') };
}

// ---------- compare ----------
export interface CmpSide { title: string; lines: string[] }
export interface CmpStep { l: number; r: number; note: string; warn: boolean }
export function normCompare(p: Record<string, any>): { left: CmpSide; right: CmpSide; steps: CmpStep[] } {
  const side = (s: any, d: string): CmpSide => ({ title: isObj(s) ? str(s.title, d) : d, lines: str(isObj(s) ? s.code : '').replace(/\r/g, '').split('\n').slice(0, 30) });
  const left = side(p?.left, 'Left'), right = side(p?.right, 'Right');
  const nb = (ls: string[]) => ls.map((l, i) => (l.trim() ? i : -1)).filter((i) => i >= 0);
  const li = nb(left.lines), ri = nb(right.lines);
  const notes = arr(p?.notes).slice(0, 20).map((n) => str(n));
  const n = Math.max(notes.length || Math.max(li.length, ri.length), 1);
  const steps: CmpStep[] = [];
  for (let i = 0; i < n; i++) {
    const raw = notes[i] ?? '', warn = raw.startsWith('!');
    steps.push({ l: li.length ? li[Math.min(i, li.length - 1)] : -1, r: ri.length ? ri[Math.min(i, ri.length - 1)] : -1, note: warn ? raw.slice(1).trim() : raw, warn });
  }
  return { left, right, steps };
}

// ---------- bits ----------
export type BitOp = '|=' | '&=' | '^=' | '<<' | '>>' | '!' | '+=' | '-=';
export const BIT_OPS: BitOp[] = ['|=', '&=', '^=', '<<', '>>', '!', '+=', '-='];
export interface BitStep { op: BitOp; arg: number }
export function normBits(p: Record<string, any>): { width: 8 | 16 | 32; value: number; ops: BitStep[] } {
  const width = ([8, 16, 32] as number[]).includes(p?.width) ? (p.width as 8 | 16 | 32) : 8;
  const mod = 2 ** width;
  const wrap = (v: number) => ((Math.floor(v) % mod) + mod) % mod;
  const ops = arr(p?.ops).filter(isObj).filter((o) => BIT_OPS.includes(o.op)).slice(0, 10).map((o) => ({ op: o.op as BitOp, arg: wrap(num(o.arg, 0)) }));
  return { width, value: wrap(num(p?.value, 0)), ops };
}
export function applyOp(width: number, v: number, op: BitOp, arg: number): { value: number; lost: boolean } {
  const M = (1n << BigInt(width)) - 1n, a = BigInt(Math.floor(arg)), x = BigInt(v);
  switch (op) {
    case '|=': return { value: Number(x | a), lost: false };
    case '&=': return { value: Number(x & a), lost: false };
    case '^=': return { value: Number(x ^ a), lost: false };
    case '!': return { value: Number(~x & M), lost: false };
    case '<<': { const s = a > 64n ? 64n : a; const r = x << s; return { value: Number(r & M), lost: (r >> BigInt(width)) !== 0n }; }
    case '>>': { const s = a > 64n ? 64n : a; return { value: Number(x >> s), lost: (x & ((1n << s) - 1n)) !== 0n }; }
    case '+=': { const r = x + a; return { value: Number(r & M), lost: r > M }; }
    case '-=': { const r = x - a; return { value: Number(r & M), lost: r < 0n }; }
  }
}
export const hex = (v: number, width: number) => '0x' + v.toString(16).toUpperCase().padStart(width / 4, '0');
export function opLabel(op: BitOp, arg: number, width: number): string {
  const a = hex(arg, width);
  return op === '!' ? '!x' : op === '<<' || op === '>>' ? `x ${op} ${arg}` : `x ${op} ${a}`;
}
export function opHelp(op: BitOp): string {
  return ({
    '|=': 'OR: a 1 in the mask turns that bit ON',
    '&=': 'AND: a 0 in the mask turns that bit OFF',
    '^=': 'XOR: a 1 in the mask flips that bit',
    '<<': 'Shift left: bits slide left, 0 comes in',
    '>>': 'Shift right: bits slide right, 0 comes in',
    '!': 'NOT: every bit flips',
    '+=': 'Add. Too big? Rust debug panics (fuse blows). wrapping_add wraps around',
    '-=': 'Subtract. Below 0? Rust debug panics. wrapping_sub wraps around',
  } as Record<BitOp, string>)[op];
}
/** Bit positions (0 = LSB) the operand points at. */
export function maskBits(op: BitOp, arg: number, width: number): number[] {
  if (op === '<<' || op === '>>' || op === '!' || op === '+=' || op === '-=') return [];
  const out: number[] = [];
  for (let i = 0; i < width; i++) { const on = Math.floor(arg / 2 ** i) % 2 === 1; if (op === '&=' ? !on : on) out.push(i); }
  return out;
}

// ---------- tree ----------
export interface TNode { label: string; depth: number; parent: number; x: number; kids: number[] }
export function normTree(p: Record<string, any>): { nodes: TNode[]; leaves: number; maxDepth: number } {
  const nodes: TNode[] = [];
  const walk = (n: any, depth: number, parent: number) => {
    if (nodes.length >= 31 || depth > 5) return;
    const me = nodes.length; const o = isObj(n) ? n : { label: n };
    nodes.push({ label: str(o.label, '?'), depth, parent, x: 0, kids: [] });
    if (parent >= 0) nodes[parent].kids.push(me);
    for (const c of arr(o.children).slice(0, 8)) walk(c, depth + 1, me);
  };
  walk(isObj(p?.root) ? p.root : { label: 'root' }, 0, -1);
  let leaf = 0;
  const lay = (i: number) => {
    const n = nodes[i];
    if (!n.kids.length) { n.x = leaf++; return; }
    n.kids.forEach(lay); n.x = (nodes[n.kids[0]].x + nodes[n.kids[n.kids.length - 1]].x) / 2;
  };
  lay(0);
  return { nodes, leaves: Math.max(leaf, 1), maxDepth: Math.max(...nodes.map((n) => n.depth)) };
}
