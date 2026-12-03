// Static checks that run before the program: names, moves, mutability, simple type mismatches.
import { Program, N, Ty, FnDef } from './parser';
import { RustErr } from './lexer';
import { parseFmt, Piece } from './format';

const T = (n: string, ...a: Ty[]): Ty => ({ n, a });
const REF = (t: Ty, mut = false): Ty => ({ n: '&', a: [t], mut });
const UNITT = T('tuple');
const INTN = ['i8', 'i16', 'i32', 'i64', 'i128', 'isize', 'u8', 'u16', 'u32', 'u64', 'u128', 'usize'];
const isInt = (t: Ty | null) => !!t && (INTN.includes(t.n) || t.n === '{int}');
const isFloat = (t: Ty | null) => !!t && (t.n === 'f32' || t.n === 'f64' || t.n === '{float}');
const isNum = (t: Ty | null) => isInt(t) || isFloat(t);
const isUnit = (t: Ty | null) => !!t && t.n === 'tuple' && t.a.length === 0;
const strip = (t: Ty | null): Ty | null => { while (t && t.n === '&') t = t.a[0]; return t; };
const BUILTIN_TYPES = new Set([...INTN, 'f32', 'f64', 'bool', 'char', 'str', 'String', 'Vec', 'Option', 'Result', 'tuple', 'array', 'slice', '&', 'fn', '!', '_', 'ParseIntError', 'ParseFloatError']);
const PATH_HEADS = new Set([...INTN, 'f32', 'f64', 'bool', 'char', 'str', 'String', 'Vec', 'Option', 'Result', 'std', 'core', 'cmp', 'mem', 'consts', 'Some', 'None']);
const MUT_METHODS: Record<string, Set<string>> = {
  Vec: new Set(['push', 'pop', 'insert', 'remove', 'clear', 'sort', 'sort_by', 'sort_by_key', 'sort_unstable', 'reverse', 'truncate', 'extend', 'extend_from_slice', 'append', 'retain', 'dedup', 'swap', 'drain', 'resize', 'fill', 'iter_mut', 'swap_remove', 'get_mut', 'first_mut', 'last_mut']),
  String: new Set(['push', 'push_str', 'insert', 'insert_str', 'pop', 'clear', 'truncate', 'remove', 'extend', 'retain']),
  HashMap: new Set(['insert', 'remove', 'clear', 'entry', 'get_mut', 'extend', 'retain', 'values_mut', 'iter_mut']),
  Option: new Set(['take', 'insert', 'replace', 'get_or_insert_with', 'as_mut']),
};
MUT_METHODS.array = MUT_METHODS.Vec;
const UNIVERSAL = new Set(['into', 'try_into', 'borrow', 'borrow_mut', 'as_ref', 'as_mut', 'to_owned']);

export function tyStr(t: Ty | null): string {
  if (!t) return '_';
  switch (t.n) {
    case '&': return `&${t.mut ? 'mut ' : ''}${tyStr(t.a[0])}`;
    case 'tuple': return t.a.length === 1 ? `(${tyStr(t.a[0])},)` : `(${t.a.map(tyStr).join(', ')})`;
    case 'array': return `[${tyStr(t.a[0])}; _]`;
    case 'slice': return `[${tyStr(t.a[0])}]`;
    case '{int}': return '{integer}'; case '{float}': return '{float}';
  }
  return t.n + (t.a.length ? `<${t.a.map(tyStr).join(', ')}>` : '');
}
const q = (t: Ty | null) => `\`${tyStr(t)}\``;

function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

interface Moved { line: number; to: string; let?: string; loop?: number }
interface Var { name: string; mut: boolean; ty: Ty | null; init: boolean; deferred: boolean; param: boolean; moved: Moved | null; depth: number }
type Snap = Map<Var, Moved | null>;
interface Loop { id: number; label?: string; pass: number; breaks: Snap[]; conts: Snap[] }

class Checker {
  scopes: Map<string, Var>[] = [];
  loops: Loop[] = []; loopSerial = 0; dead = false;
  closures: { depth: number; used: Set<Var> }[] = [];
  owner?: string; curRet: Ty | null = null; inClosure = 0;
  constructor(public p: Program) {}

  err(code: string, line: number, message: string, simple: string): never { throw new RustErr(code, line, message, simple); }

  run() {
    const p = this.p;
    if (!p.fns.has('main')) this.err('E0601', 1, '`main` function not found in crate', 'Every Rust program starts at `fn main() { ... }`. Add it, like the power switch of a circuit.');
    for (const s of p.structs.values()) for (const f of s.fields) this.rt(f.ty, s.line);
    for (const e of p.enums.values()) for (const v of e.variants) for (const f of v.fields) this.rt(f.ty, e.line);
    const fns: { f: FnDef; owner?: string }[] = [...p.fns.values()].map(f => ({ f }));
    for (const [o, m] of p.impls) {
      if (!p.structs.has(o) && !p.enums.has(o)) this.err('E0412', [...m.values()][0]?.line ?? 1, `cannot find type \`${o}\` in this scope`, `The type \`${o}\` does not exist. Make it with \`struct ${o} { ... }\` first.`);
      for (const f of m.values()) fns.push({ f, owner: o });
    }
    for (const c of p.consts.values()) { this.scopes = [new Map()]; this.rt(c.ty, c.line); const t = this.ex(c.e); this.compat(this.rt(c.ty, c.line), t, c.line); }
    fns.sort((a, b) => a.f.line - b.f.line).forEach(({ f, owner }) => this.checkFn(f, owner));
  }

  // ---------- types ----------
  rt(t: Ty, line = t.line ?? 0): Ty {
    if (t.n === 'Self') { if (!this.owner) this.err('E0411', line, 'cannot find type `Self` in this scope', '`Self` only works inside an `impl` block.'); return T(this.owner); }
    const a = t.a.map(x => this.rt(x, line));
    const ok = BUILTIN_TYPES.has(t.n) || this.p.structs.has(t.n) || this.p.enums.has(t.n) || t.n === 'HashMap' && this.p.uses.has('HashMap') || t.n === 'Ordering' && this.p.uses.has('Ordering');
    if (!ok) {
      const hint = t.n === 'HashMap' ? ` Add \`use std::collections::HashMap;\` at the top.` : t.n === 'Ordering' ? ' Add `use std::cmp::Ordering;` at the top.' : '';
      this.err('E0412', line, `cannot find type \`${t.n}\` in this scope`, `Rust does not know a type called \`${t.n}\`.${hint || ' Check the spelling, or make it with `struct`/`enum`.'}`);
    }
    return { ...t, a };
  }
  isCopy(t: Ty | null): boolean {
    if (!t) return true;
    switch (t.n) {
      case 'String': case 'Vec': case 'HashMap': return false;
      case 'tuple': case 'array': case 'Option': case 'Result': return t.a.every(x => this.isCopy(x));
    }
    const s = this.p.structs.get(t.n) ?? this.p.enums.get(t.n);
    return s ? s.derives.has('Copy') : true;
  }
  // can a value of type `f` be used where `e` is expected?
  compat(e: Ty | null, f: Ty | null, line = 0, what = ''): void { if (!this.ok(e, f)) this.mismatch(e!, f!, line, what); }
  ok(e: Ty | null, f: Ty | null): boolean {
    if (!e || !f || e.n === '_' || f.n === '_' || f.n === '!' || e.n === '!' || (e.n === 'fn' && f.n === 'closure')) return true;
    if (f.n === '{int}') return isInt(e);
    if (f.n === '{float}') return isFloat(e);
    if (e.n === '{int}') return isInt(f);
    if (e.n === '{float}') return isFloat(f);
    if (e.n === '&' && f.n === '&') {
      if (e.mut && !f.mut) return false;
      const a = e.a[0], b = f.a[0];
      if (b.n === '&') return this.ok(e, b);
      if (a.n === 'str') return b.n === 'str' || b.n === 'String';
      if (a.n === 'slice') return ['slice', 'array', 'Vec'].includes(b.n) && this.ok(a.a[0], b.a[0]);
      return this.ok(a, b);
    }
    if (e.n !== f.n) return false;
    if (e.n === 'tuple' && e.a.length !== f.a.length) return false;
    return e.a.every((x, i) => !f.a[i] || this.ok(x, f.a[i]));
  }
  mismatch(e: Ty, f: Ty, line: number, what = ''): never {
    const found = f.n === '{int}' ? 'integer' : f.n === '{float}' ? 'floating-point number' : q(f);
    const gave = f.n === '{int}' ? 'a whole number' : f.n === '{float}' ? 'a decimal number' : `a value of type ${q(f)}`;
    let simple = `This place needs type ${q(e)}, but you gave ${gave}. Types must match, like a 5 V pin cannot take a 230 V wire.`;
    if (e.n === 'String' && f.n === '&' && f.a[0].n === 'str') simple = 'A string in quotes is a `&str` (a borrowed view). A `String` owns its text. Write `String::from("...")` or `"...".to_string()`.';
    else if (e.n === '&' && e.a[0].n === 'str' && f.n === 'String') simple = 'A `String` owns its text, but this place wants a `&str` view. Write `&name` to lend it.';
    else if (isFloat(e) && f.n === '{int}') simple = `A whole number like \`5\` is not a decimal number. Write \`5.0\` for ${q(e)}.`;
    else if (isInt(e) && f.n === '{float}') simple = 'A decimal number like `5.0` does not fit in a whole-number box. Use a whole number, or change the type to `f64`.';
    else if (e.n === 'bool') simple = 'This place needs `true` or `false`. A number is not a yes/no signal in Rust, so write a comparison like `x > 0`.';
    this.err('E0308', line, `mismatched types: expected ${q(e)}, found ${found}${what ? ' (' + what + ')' : ''}`, simple);
  }

  // ---------- scopes & moves ----------
  push() { this.scopes.push(new Map()); }
  pop() { this.scopes.pop(); }
  declare(name: string, ty: Ty | null, mut: boolean, init = true, param = false): Var {
    const v: Var = { name, mut, ty, init, deferred: !init, param, moved: null, depth: this.scopes.length - 1 };
    this.scopes[this.scopes.length - 1].set(name, v); return v;
  }
  lookup(name: string): Var | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      const v = this.scopes[i].get(name);
      if (v) { for (const c of this.closures) if (i < c.depth) c.used.add(v); return v; }
    }
    return undefined;
  }
  snap(): Snap { const s: Snap = new Map(); for (const sc of this.scopes) for (const v of sc.values()) s.set(v, v.moved); return s; }
  union(snaps: Snap[]) {
    const all = new Set<Var>(); snaps.forEach(s => s.forEach((_, v) => all.add(v)));
    all.forEach(v => { v.moved = snaps.map(s => s.get(v)).find(m => m) ?? null; });
  }
  branches(fns: (() => void)[]) {
    const base = this.snap(), live: Snap[] = [];
    for (const f of fns) {
      base.forEach((m, v) => { v.moved = m; }); this.dead = false; f();
      if (!this.dead) live.push(this.snap());
    }
    if (live.length) { this.union(live); this.dead = false; } else this.dead = true;
  }
  useVar(v: Var, node: N, mode: string, to: string, lt?: string): Ty | null {
    if (!v.init) this.err('E0381', node.line, `used binding \`${v.name}\` isn't initialized`, `\`${v.name}\` was declared but never given a value. Give it one first, like \`let ${v.name} = 0;\`.`);
    if (v.moved) this.movedErr(v, node, mode);
    if (mode === 'move' && !this.isCopy(v.ty)) v.moved = { line: node.line, to, let: lt, loop: this.loops.length ? this.loops[this.loops.length - 1].id : undefined };
    return v.ty;
  }
  movedErr(v: Var, node: N, mode: string): never {
    const m = v.moved!, n = v.name;
    const prev = m.loop !== undefined && this.loops.some(l => l.id === m.loop && l.pass === 2);
    const kind = mode === 'borrow' ? 'borrow' : 'use';
    const simple = prev
      ? `You gave the box \`${n}\` away on line ${m.line}, inside a loop. The loop comes round again and the box is already gone, like a wire moved to another terminal in round one. Lend it with \`&${n}\`, or write \`${n}.clone()\`.`
      : `You gave the box \`${n}\` ${m.to} on line ${m.line}. Like moving a wire to a new terminal: the old terminal is now empty. ${m.let ? `Use \`${m.let}\`, or write` : `Lend it with \`&${n}\` instead, or write`} \`${n}.clone()\` to make a copy.`;
    this.err('E0382', node.line, `${kind} of moved value: \`${n}\`${prev ? ' (value moved here, in previous iteration of loop)' : ''}`, simple);
  }
  markMoved(e: N, to: string) {
    if (e.t === 'path' && e.segs.length === 1) {
      const v = this.lookup(e.segs[0]);
      if (v && v.ty && !this.isCopy(v.ty)) v.moved = { line: e.line, to, loop: this.loops.length ? this.loops[this.loops.length - 1].id : undefined };
    }
  }
  needMut(e: N, kind: 'borrow' | 'assign') {
    const place = this.placeStr(e);
    const behind = (shown: string): never => kind === 'borrow'
      ? this.err('E0596', e.line, `cannot borrow \`${shown}\` as mutable, as it is behind a \`&\` reference`, 'You only have a read-only view (`&`) of this data. To change it you need a read-write view: use `&mut` in the type where it is passed in.')
      : this.err('E0594', e.line, `cannot assign to \`${shown}\`, which is behind a \`&\` reference`, 'You only have a read-only view (`&`) of this data. To change it you need a read-write view: use `&mut` in the type where it is passed in.');
    let cur = e;
    for (;;) {
      if (cur.t === 'path' && cur.segs.length === 1) {
        const v = this.lookup(cur.segs[0]); if (!v || !v.ty) return;
        if (cur === e && kind === 'assign') return;
        if (v.ty.n === '&') { if (v.ty.mut) return; behind(cur === e ? `*${v.name}` : place); }
        if (!v.mut) {
          const msg = kind === 'borrow' ? `cannot borrow \`${place}\` as mutable, as ${cur === e ? 'it' : `\`${v.name}\``} is not declared as mutable` : `cannot assign to \`${place}\`, as \`${v.name}\` is not declared as mutable`;
          this.err(kind === 'borrow' ? 'E0596' : 'E0594', e.line, msg, `\`${v.name}\` is a locked box: it was made with \`let ${v.name}\` and no \`mut\`, so it cannot change. Write \`let mut ${v.name}\` to unlock it, like a write-protected register.`);
        }
        return;
      }
      if (cur.t === 'field' || cur.t === 'index') {
        const bt: Ty | null = cur.e._t;
        if (bt && bt.n === '&') { if (bt.mut) return; behind(place); }
        cur = cur.e; continue;
      }
      if (cur.t === 'un' && cur.op === '*') { const bt: Ty | null = cur.e._t; if (bt && bt.n === '&' && !bt.mut) behind(place); }
      return;
    }
  }
  placeStr(e: N): string {
    switch (e.t) {
      case 'path': return e.segs.join('::');
      case 'field': return `${this.placeStr(e.e)}.${e.name}`;
      case 'index': return `${this.placeStr(e.e)}[..]`;
      case 'un': return `*${this.placeStr(e.e)}`;
    }
    return '_';
  }

  // ---------- functions ----------
  checkFn(f: FnDef, owner?: string) {
    this.owner = owner; this.scopes = [new Map()]; this.loops = []; this.dead = false; this.closures = []; this.inClosure = 0;
    const ret = f.ret ? this.rt(f.ret, f.ret.line ?? f.line) : UNITT;
    this.curRet = ret;
    if (f.self) {
      if (!owner) this.err('E0424', f.line, '`self` is not valid here', '`self` only works inside an `impl` block.');
      const o = T(owner!);
      this.declare('self', f.self === 'ref' ? REF(o) : f.self === 'mut' ? REF(o, true) : o, f.self === 'mutval');
    }
    for (const p of f.params) this.bindPat(p.pat, this.rt(p.ty, f.line), true, true);
    const body = f.body, bt = this.block(body);
    if (!body.tail && !this.dead && !isUnit(ret) && ret.n !== '!') {
      const last = body.stmts[body.stmts.length - 1];
      const hint = last && last.t === 'expr' && last.semi ? 'A `;` at the end turns the answer into nothing `()`. Remove the last `;`.'
        : `The function must give back ${q(ret)}, but its last line gives nothing. Put the answer as the last line, without \`;\`.`;
      this.err('E0308', f.ret?.line ?? f.line, `mismatched types: expected ${q(ret)}, found \`()\``, hint);
    }
    if (body.tail) {
      if (isUnit(ret) && bt && !isUnit(bt) && bt.n !== '!') this.mismatch(ret, bt, body.tail.line, 'function returns `()`');
      else this.compat(ret, bt, body.tail.line);
    }
    this.owner = undefined;
  }
  bindPat(p: N, ty: Ty | null, init = true, param = false) {
    switch (p.t) {
      case 'pbind': {
        if (!p.sub && !p.mut && /^[A-Z]/.test(p.name) && (p.name === 'None' || this.p.consts.has(p.name) || this.p.structs.get(p.name)?.kind === 'unit')) return;
        if (p.sub) this.bindPat(p.sub, ty, init);
        this.declare(p.name, p.sub?.t === 'prest' ? null : ty, p.mut, init, param); return;
      }
      case 'ptuple': p.ps.forEach((q: N, i: number) => this.bindPat(q, ty && ty.n === 'tuple' && ty.a.length === p.ps.length ? ty.a[i] : null, init)); return;
      case 'pslice': p.ps.forEach((q: N) => this.bindPat(q, null, init)); return;
      case 'pref': this.bindPat(p.p, ty && ty.n === '&' ? ty.a[0] : null, init); return;
      case 'por': p.ps.forEach((q: N, i: number) => { if (i === 0) this.bindPat(q, ty, init); else this.checkPatNames(q); }); return;
      case 'ppath': this.variantOf(p.segs, p.line); return;
      case 'ptstruct': {
        const vd = this.variantOf(p.segs, p.line, p.ps.some((q: N) => q.t === 'prest') ? undefined : p.ps.length);
        const last = p.segs[p.segs.length - 1];
        p.ps.forEach((q: N, i: number) => {
          let ct: Ty | null = null;
          if (vd) ct = this.rt(vd[i]?.ty ?? { n: '_', a: [] }, p.line);
          else if (ty && ty.n !== '&') ct = last === 'Some' ? ty.a[0] ?? null : last === 'Ok' ? ty.a[0] ?? null : last === 'Err' ? ty.a[1] ?? null : null;
          this.bindPat(q, ct && ct.n !== '_' ? ct : null, init);
        });
        return;
      }
      case 'pstruct': {
        const sd = this.p.structs.get(p.segs[0] === 'Self' && this.owner ? this.owner : p.segs[0]);
        const ed = p.segs.length === 2 ? this.p.enums.get(p.segs[0] === 'Self' && this.owner ? this.owner : p.segs[0]) : undefined;
        const fields = sd ? sd.fields : ed?.variants.find(v => v.name === p.segs[1])?.fields;
        if (!fields) this.err('E0422', p.line, `cannot find struct, variant or union type \`${p.segs.join('::')}\` in this scope`, `Rust does not know \`${p.segs.join('::')}\`.`);
        for (const f of p.fields) {
          const fd = fields!.find(x => x.name === f.name);
          if (!fd) this.err('E0026', p.line, `\`${p.segs.join('::')}\` does not have a field named \`${f.name}\``, `\`${f.name}\` is not a field here.`);
          this.bindPat(f.p, ty && ty.n !== '&' ? this.rt(fd!.ty, p.line) : null, init);
        }
        return;
      }
    }
  }
  checkPatNames(p: N) { void p; }
  // check `Enum::Variant` / `Some` exists; returns the field list if known
  variantOf(segs: string[], line: number, arity?: number): { name: string; ty: Ty }[] | undefined {
    const owner = (s: string) => (s === 'Self' && this.owner ? this.owner : s);
    if (segs.length === 1) {
      const n = segs[0];
      if (['Some', 'Ok', 'Err', 'None'].includes(n)) return undefined;
      const sd = this.p.structs.get(owner(n)); if (sd) return sd.fields;
      this.err('E0531', line, `cannot find tuple struct or tuple variant \`${n}\` in this scope`, `Rust does not know \`${n}\`. Check the spelling, or write \`EnumName::${n}\`.`);
    }
    const ed = this.p.enums.get(owner(segs[0]));
    if (ed) {
      const vd = ed.variants.find(v => v.name === segs[1]);
      if (!vd) this.err('E0599', line, `no variant or associated item named \`${segs[1]}\` found for enum \`${ed.name}\` in the current scope`, `The enum \`${ed.name}\` has no variant \`${segs[1]}\`. Its variants are: ${ed.variants.map(v => v.name).join(', ')}.`);
      if (arity !== undefined && vd!.fields.length !== arity && !(arity === 0)) this.err('E0023', line, `this pattern has ${arity} field${arity === 1 ? '' : 's'}, but the corresponding tuple variant has ${vd!.fields.length}`, `\`${segs[1]}\` holds ${vd!.fields.length} value(s), but the pattern lists ${arity}.`);
      return vd!.fields;
    }
    if (segs[0] === 'Ordering') return undefined;
    this.err('E0433', line, `failed to resolve: use of undeclared type \`${segs[0]}\``, `Rust does not know a type called \`${segs[0]}\`.`);
  }

  // ---------- blocks & statements ----------
  block(b: N): Ty | null {
    this.push();
    for (const s of b.stmts) this.stmt(s);
    const t = b.tail ? this.ex(b.tail) : this.dead ? T('!') : UNITT;
    this.pop(); b._t = t; return t;
  }
  stmt(s: N) {
    if (s.t === 'expr') { this.ex(s.e); return; }
    const decl = s.ty ? this.rt(s.ty, s.line) : null;
    const name = s.pat.t === 'pbind' ? s.pat.name : undefined;
    let it: Ty | null = null;
    if (s.init) {
      it = this.ex(s.init, 'move', name ? `to \`${name}\`` : 'away', name);
      if (decl) this.compat(decl, it, s.init.line);
    }
    if (s.els) { const d = this.dead; this.bindPatTemp(s.pat); this.block(s.els); this.dead = d; }
    const fin = decl ?? (it && it.n === '!' ? null : it);
    if (s.pat.t === 'pbind' && !s.pat.sub) this.bindPat(s.pat, fin, !!s.init);
    else this.bindPat(s.pat, fin, true);
  }
  bindPatTemp(p: N) { void p; }

  // ---------- expressions ----------
  ex(e: N, mode = 'move', to = 'away', lt?: string): Ty | null { const t = this.ex1(e, mode, to, lt); e._t = t; return t; }
  ex1(e: N, mode: string, to: string, lt?: string): Ty | null {
    switch (e.t) {
      case 'int': return T(e.suf ?? '{int}');
      case 'float': return T('{float}');
      case 'str': return REF(T('str'));
      case 'char': return T('char');
      case 'bool': return T('bool');
      case 'path': return this.pathEx(e, mode, to, lt);
      case 'tuple': return e.es.length ? T('tuple', ...e.es.map((x: N) => this.ex(x) ?? T('_'))) : UNITT;
      case 'array': case 'repeat': {
        const ts: (Ty | null)[] = e.t === 'array' ? e.es.map((x: N) => this.ex(x)) : [this.ex(e.e), this.ex(e.n)].slice(0, 1);
        const el = ts.find(x => x && x.n !== '{int}' && x.n !== '{float}') ?? ts[0] ?? T('_');
        return T(e.vec ? 'Vec' : 'array', el);
      }
      case 'un': {
        const t = this.ex(e.e, e.op === '*' ? 'borrow' : 'move');
        if (e.op === '*') return t && t.n === '&' ? t.a[0] : null;
        if (e.op === '!' && t && !isInt(t) && t.n !== 'bool' && t.n !== '_') this.err('E0600', e.line, `cannot apply unary operator \`!\` to type ${q(t)}`, 'The `!` flips a yes/no value or the bits of a whole number. This type is neither.');
        if (e.op === '-' && t && (INTN.slice(6).includes(t.n))) this.err('E0600', e.line, `cannot apply unary operator \`-\` to type ${q(t)}`, 'An unsigned number (`u8`, `u32`...) cannot be negative. Use a signed type like `i32`.');
        return t;
      }
      case 'ref': { const t = this.ex(e.e, 'borrow'); if (e.mut) this.needMut(e.e, 'borrow'); return t ? REF(t, e.mut) : null; }
      case 'bin': return this.binEx(e);
      case 'assign': return this.assignEx(e);
      case 'as': { this.ex(e.e); return this.rt(e.ty, e.line); }
      case 'call': return this.callEx(e);
      case 'mcall': return this.mcallEx(e);
      case 'field': return this.fieldEx(e);
      case 'index': return this.indexEx(e);
      case 'try': {
        const t = this.ex(e.e);
        if (!this.inClosure && !(this.curRet && (this.curRet.n === 'Option' || this.curRet.n === 'Result')))
          this.err('E0277', e.line, 'the `?` operator can only be used in a function that returns `Result` or `Option`', 'The `?` sends an error up to the caller, so this function must say it returns a `Result` or `Option`. Write `-> Result<..., ...>`, or use `match` here.');
        return t && (t.n === 'Option' || t.n === 'Result') && t.a[0] && t.a[0].n !== '_' ? t.a[0] : null;
      }
      case 'range': {
        const a = e.lo ? this.ex(e.lo) : null, b = e.hi ? this.ex(e.hi) : null;
        if (a && b && !this.ok(a, b) && !this.ok(b, a)) this.mismatch(a, b, e.line);
        const t = a && a.n !== '{int}' ? a : b ?? a;
        return t ? T('Range', t) : T('Range');
      }
      case 'slit': return this.slitEx(e);
      case 'block': return this.block(e);
      case 'if': return this.ifEx(e);
      case 'letc': {
        const t = this.ex(e.e, 'borrow'); this.bindPat(e.pat, t && t.n === '&' ? null : t); return T('bool');
      }
      case 'match': return this.matchEx(e);
      case 'while': this.loop(e, () => { this.push(); this.cond(e.c); this.block(e.body); this.pop(); }, false); return UNITT;
      case 'loop': this.loop(e, () => { this.block(e.body); }, true); return e.hasBreak ? null : T('!');
      case 'for': return this.forEx(e);
      case 'break': case 'continue': {
        if (!this.loops.length) this.err('E0268', e.line, `\`${e.t}\` outside of a loop`, `\`${e.t}\` only works inside \`loop\`, \`while\` or \`for\`.`);
        const L = e.label ? this.loops.find(l => l.label === e.label) : this.loops[this.loops.length - 1];
        if (!L) this.err('E0426', e.line, `use of undeclared label \`${e.label}\``, `There is no loop named \`${e.label}\`.`);
        if (e.e) this.ex(e.e);
        (e.t === 'break' ? L!.breaks : L!.conts).push(this.snap());
        this.dead = true; return T('!');
      }
      case 'return': {
        const t = e.e ? this.ex(e.e) : UNITT;
        if (!this.inClosure && this.curRet) { if (e.e) this.compat(this.curRet, t, e.e.line); else if (!isUnit(this.curRet) && this.curRet.n !== '!') this.mismatch(this.curRet, UNITT, e.line); }
        this.dead = true; return T('!');
      }
      case 'closure': return this.closureEx(e);
      case 'mac': return this.macEx(e);
    }
    return null;
  }
  cond(c: N) {
    const t = this.ex(c, 'borrow');
    if (t && t.n !== 'bool' && t.n !== '_' && t.n !== '!') this.mismatch(T('bool'), t, c.line);
  }
  pathEx(e: N, mode: string, to: string, lt?: string): Ty | null {
    const segs: string[] = e.segs;
    if (segs.length > 1) return this.assocPath(e);
    const n = segs[0], v = this.lookup(n);
    if (v) return this.useVar(v, e, mode, to, lt);
    const c = this.p.consts.get(n); if (c) return this.rt(c.ty, c.line);
    if (this.p.fns.has(n) || ['Some', 'Ok', 'Err'].includes(n) || ((n === 'max' || n === 'min') && this.p.uses.has(n))) return T('fn');
    if (n === 'None') return T('Option');
    const sd = this.p.structs.get(n === 'Self' && this.owner ? this.owner : n);
    if (sd) return sd.kind === 'unit' ? T(sd.name) : T('fn');
    return this.unknownName(n, e.line, false);
  }
  unknownName(n: string, line: number, isFn: boolean): never {
    const cands = new Set<string>();
    this.scopes.forEach(s => s.forEach((_, k) => cands.add(k)));
    if (isFn) this.p.fns.forEach((_, k) => cands.add(k)); else this.p.consts.forEach((_, k) => cands.add(k));
    let best = '', bd = (n.length <= 2 ? 1 : Math.max(2, Math.floor(n.length / 3))) + 1;
    cands.forEach(c => { const d = lev(n, c); if (d < bd && c !== n) { bd = d; best = c; } });
    const what = isFn ? 'function' : 'value';
    this.err('E0425', line, `cannot find ${what} \`${n}\` in this scope`,
      `Rust does not know the name \`${n}\` here.${best ? ` Did you mean \`${best}\`?` : ''} Check the spelling, or make it first with \`${isFn ? `fn ${n}() { ... }` : `let ${n} = ...;`}\`. A name only lives inside the \`{ }\` where it was made.`);
  }
  assocPath(e: N): Ty | null {
    let segs: string[] = e.segs.map((s: string) => (s === 'Self' && this.owner ? this.owner : s));
    if (segs[0] === 'std' || segs[0] === 'core') return null;
    const [a, b] = segs.slice(-2);
    const ed = this.p.enums.get(a);
    if (ed) {
      const vd = ed.variants.find(v => v.name === b);
      if (vd) return vd.kind === 'unit' ? T(a) : T('fn');
      if (!this.p.impls.get(a)?.has(b)) this.err('E0599', e.line, `no variant or associated item named \`${b}\` found for enum \`${a}\` in the current scope`, `The enum \`${a}\` has no variant \`${b}\`. Its variants are: ${ed.variants.map(v => v.name).join(', ')}.`);
      return T('fn');
    }
    if (this.p.structs.has(a)) { if (!this.p.impls.get(a)?.has(b)) this.err('E0599', e.line, `no function or associated item named \`${b}\` found for struct \`${a}\` in the current scope`, `\`${a}\` has no function \`${b}\`. Check the spelling, or add it inside \`impl ${a} { ... }\`.`); return T('fn'); }
    this.headOk(a, e.line);
    if (INTN.includes(a) && (b === 'MAX' || b === 'MIN')) return T(a);
    if ((a === 'f64' || a === 'f32') && /^[A-Z_0-9]+$/.test(b)) return T(a);
    if (a === 'consts') return T('f64');
    if (a === 'Ordering') return T('Ordering');
    return T('fn');
  }
  headOk(a: string, line: number) {
    if (PATH_HEADS.has(a) || a === 'Ordering' && this.p.uses.has('Ordering') || a === 'HashMap' && this.p.uses.has('HashMap') || this.p.structs.has(a) || this.p.enums.has(a)) return;
    const hint = a === 'HashMap' ? ' Add `use std::collections::HashMap;` at the top.' : a === 'Ordering' ? ' Add `use std::cmp::Ordering;` at the top.' : ' Check the spelling.';
    this.err('E0433', line, `failed to resolve: use of undeclared type \`${a}\``, `Rust does not know a type called \`${a}\`.${hint}`);
  }
  argc(name: string, want: number, got: number, line: number) {
    if (want !== got) this.err('E0061', line, `this function takes ${want} argument${want === 1 ? '' : 's'} but ${got} argument${got === 1 ? ' was' : 's were'} supplied`,
      `\`${name}\` needs exactly ${want} value${want === 1 ? '' : 's'} (like ${want} input pin${want === 1 ? '' : 's'}), but you gave ${got}.`);
  }
  callDef(def: FnDef, args: N[], node: N, label: string, skip = 0): Ty | null {
    const ps = def.params.slice(skip);
    this.argc(def.name, ps.length, args.length, node.line);
    args.forEach((a, i) => { const t = this.ex(a, 'move', `to ${label}`); this.compat(this.rt(ps[i].ty, def.line), t, a.line); });
    const saved = this.owner; this.owner = def.owner;
    const r = def.ret ? this.rt(def.ret, def.line) : UNITT; this.owner = saved; return r;
  }
  callEx(e: N): Ty | null {
    const f = e.f;
    const argsMove = (to: string) => e.args.map((a: N) => this.ex(a, 'move', to));
    if (f.t === 'path' && f.segs.length === 1) {
      const n: string = f.segs[0], v = this.lookup(n);
      if (v) { this.useVar(v, f, 'borrow', ''); argsMove('into the closure'); return null; }
      const def = this.p.fns.get(n);
      if (def) return this.callDef(def, e.args, e, `function \`${n}\``);
      if (n === 'Some' || n === 'Ok' || n === 'Err') {
        const ts = argsMove(`into \`${n}(...)\``); const t = ts[0] && ts[0].n !== '!' ? ts[0] : T('_');
        return n === 'Some' ? T('Option', t) : n === 'Ok' ? T('Result', t, T('_')) : T('Result', T('_'), t);
      }
      const sd = this.p.structs.get(n === 'Self' && this.owner ? this.owner : n);
      if (sd && sd.kind === 'tuple') {
        this.argc(n, sd.fields.length, e.args.length, e.line);
        e.args.forEach((a: N, i: number) => this.compat(this.rt(sd.fields[i].ty, e.line), this.ex(a, 'move', `into \`${n}(...)\``), a.line));
        return T(sd.name);
      }
      if ((n === 'max' || n === 'min') && this.p.uses.has(n)) { const ts = argsMove(''); return ts[0]; }
      return this.unknownName(n, f.line, true);
    }
    if (f.t === 'path') {
      const segs: string[] = f.segs.map((s: string) => (s === 'Self' && this.owner ? this.owner : s));
      const [a, b] = segs.slice(-2);
      if (segs[0] === 'std' || segs[0] === 'core') { argsMove(''); return null; }
      const ed = this.p.enums.get(a);
      if (ed && ed.variants.some(v => v.name === b)) {
        const vd = ed.variants.find(v => v.name === b)!;
        this.argc(`${a}::${b}`, vd.fields.length, e.args.length, e.line);
        e.args.forEach((x: N, i: number) => this.compat(this.rt(vd.fields[i].ty, e.line), this.ex(x, 'move', `into \`${a}::${b}(...)\``), x.line));
        return T(a);
      }
      const m = this.p.impls.get(a)?.get(b);
      if (this.p.structs.has(a) || ed) {
        if (!m) this.err('E0599', e.line, `no function or associated item named \`${b}\` found for ${ed ? 'enum' : 'struct'} \`${a}\` in the current scope`, `\`${a}\` has no function \`${b}\`. Check the spelling, or add it inside \`impl ${a} { ... }\`.`);
        if (m!.self) { argsMove(''); return m!.ret ? this.rtIn(m!.ret, a) : UNITT; }
        return this.callDef(m!, e.args, e, `function \`${a}::${b}\``);
      }
      this.headOk(a, e.line);
      if (a === 'HashMap' && this.p.uses.has('HashMap')) { argsMove(''); return T('HashMap'); }
      const ts = argsMove(`to \`${a}::${b}\``);
      if (a === 'String' && ['new', 'from', 'with_capacity'].includes(b)) return T('String');
      if (a === 'Vec' && ['new', 'with_capacity'].includes(b)) return T('Vec');
      if (a === 'Vec' && b === 'from') return T('Vec');
      void ts; return null;
    }
    this.ex(f, 'borrow'); argsMove('into the closure'); return null;
  }
  rtIn(t: Ty, owner: string): Ty { const s = this.owner; this.owner = owner; try { return this.rt(t); } finally { this.owner = s; } }
  mcallEx(e: N): Ty | null {
    const name: string = e.name;
    const rt = this.ex(e.recv, 'borrow'), base = strip(rt);
    const userDef = base && (this.p.structs.get(base.n) ?? this.p.enums.get(base.n));
    const m = userDef ? this.p.impls.get(base.n)?.get(name) : undefined;
    if (userDef && !m && !(base!.n === 'Option')) {
      const d = userDef.derives, bn = base!.n, kind = this.p.structs.has(bn) ? 'struct' : 'enum';
      const need: Record<string, string> = { clone: 'Clone', eq: 'PartialEq', ne: 'PartialEq', cmp: 'Ord', partial_cmp: 'PartialOrd' };
      const missing = (name in need && !d.has(need[name])) || name === 'to_string' || !(name in need || UNIVERSAL.has(name));
      if (missing) this.err('E0599', e.line, `no method named \`${name}\` found for ${kind} \`${bn}\` in the current scope`,
        name === 'clone' ? `\`${bn}\` cannot be copied yet. Put \`#[derive(Clone)]\` on the line above \`${kind} ${bn}\`.`
          : name === 'to_string' ? `\`${bn}\` has no \`to_string\` (it cannot be shown with \`{}\`). Print it with \`{:?}\` and \`#[derive(Debug)]\`, or write your own method.`
            : `\`${bn}\` has no method \`${name}\`. Check the spelling, or add it inside \`impl ${bn} { ... }\`.`);
    }
    let consumes = false;
    if (m) consumes = m.self === 'val' || m.self === 'mutval';
    else if (name === 'into_iter' && rt && rt.n !== '&') consumes = true;
    else if (['unwrap', 'expect', 'unwrap_or', 'unwrap_or_default', 'unwrap_or_else', 'into_bytes'].includes(name) && rt && rt.n !== '&' && !this.isCopy(rt)) consumes = true;
    const mutates = m ? m.self === 'mut' : !!(base && rt && MUT_METHODS[base.n]?.has(name));
    if (mutates) this.needMut(e.recv, 'borrow');
    if (consumes) this.markMoved(e.recv, `to method \`${name}\``);
    if (m) { if (!m.self) this.err('E0599', e.line, `no method named \`${name}\` found; \`${name}\` is an associated function, not a method`, `\`${name}\` has no \`self\`, so call it as \`${base!.n}::${name}(...)\`.`); return this.callDefM(m, e) }
    const ts = e.args.map((a: N) => this.ex(a, 'move', `to method \`${name}\``));
    return this.builtinRet(base, name, ts);
  }
  callDefM(m: FnDef, e: N): Ty | null { return this.callDef(m, e.args, e, `method \`${m.name}\``); }
  builtinRet(b: Ty | null, name: string, ts: (Ty | null)[]): Ty | null {
    if (!b) return null;
    if (b.n === 'Option' || b.n === 'Result') { if ((name === 'unwrap' || name === 'expect') && b.a[0] && b.a[0].n !== '_') return b.a[0]; if (name === 'is_some' || name === 'is_none' || name === 'is_ok' || name === 'is_err') return T('bool'); return null; }
    switch (name) {
      case 'len': return T('usize');
      case 'is_empty': case 'contains': case 'starts_with': case 'ends_with': case 'contains_key': return T('bool');
      case 'to_string': return T('String');
      case 'to_uppercase': case 'to_lowercase': return b.n === 'char' ? null : T('String');
      case 'to_owned': return b.n === 'str' ? T('String') : b;
      case 'clone': return b.n === 'str' ? REF(b) : b;
      case 'trim': case 'as_str': return b.n === 'str' || b.n === 'String' ? REF(T('str')) : null;
      case 'abs': case 'pow': case 'signum': case 'min': case 'max': case 'clamp': return isNum(b) ? b : null;
      case 'sqrt': case 'powi': case 'powf': case 'floor': case 'ceil': case 'round': case 'sin': case 'cos': return isFloat(b) ? b : null;
      case 'pop': return b.n === 'Vec' && b.a[0] && b.a[0].n !== '_' ? T('Option', b.a[0]) : null;
    }
    void ts; return null;
  }
  fieldEx(e: N): Ty | null {
    const bt = strip(this.ex(e.e, 'borrow'));
    if (!bt) return null;
    if (bt.n === 'tuple' && /^\d+$/.test(e.name)) return bt.a[+e.name] ?? null;
    const sd = this.p.structs.get(bt.n);
    if (sd) {
      const f = sd.fields.find(x => x.name === e.name);
      if (!f) this.err('E0609', e.line, `no field \`${e.name}\` on type \`${bt.n}\``, `\`${bt.n}\` has no field \`${e.name}\`. Its fields are: ${sd.fields.map(x => x.name).join(', ') || '(none)'}.`);
      return this.rtIn(f!.ty, bt.n);
    }
    if (this.p.enums.has(bt.n)) this.err('E0609', e.line, `no field \`${e.name}\` on type \`${bt.n}\``, `An enum has no fields. Use \`match\` to look inside it.`);
    return null;
  }
  indexEx(e: N): Ty | null {
    const bt = strip(this.ex(e.e, 'borrow')), it = this.ex(e.i);
    if (!bt || !it) return null;
    if (it.n === 'Range') return bt.n === 'String' || bt.n === 'str' ? T('str') : null;
    if (bt.n === 'Vec' || bt.n === 'array' || bt.n === 'slice') {
      if (isInt(it) && it.n !== '{int}' && it.n !== 'usize') this.err('E0277', e.line, `the type \`[${tyStr(bt.a[0])}]\` cannot be indexed by \`${it.n}\``, `A list position must be a \`usize\` (a number that cannot be negative). You used \`${it.n}\`. Write \`${it.n === 'i32' ? 'index as usize' : 'i as usize'}\`, or declare it as \`usize\`.`);
      return bt.a[0] && bt.a[0].n !== '_' ? bt.a[0] : null;
    }
    if ((bt.n === 'String' || bt.n === 'str') && isInt(it)) this.err('E0277', e.line, `the type \`str\` cannot be indexed by \`${it.n === '{int}' ? '{integer}' : it.n}\``, 'Text cannot be picked by number like a list, because letters can use many bytes. Use `s.chars().nth(i)`, or a slice like `&s[0..2]`.');
    if (bt.n === 'HashMap') return bt.a[1] && bt.a[1].n !== '_' ? bt.a[1] : null;
    return null;
  }
  slitEx(e: N): Ty | null {
    const segs: string[] = e.segs.map((s: string) => (s === 'Self' && this.owner ? this.owner : s));
    const sd = segs.length === 1 ? this.p.structs.get(segs[0]) : undefined;
    const ed = segs.length === 2 ? this.p.enums.get(segs[0]) : undefined;
    const fields = sd ? sd.fields : ed?.variants.find(v => v.name === segs[1])?.fields;
    if (!fields) this.err('E0422', e.line, `cannot find struct, variant or union type \`${segs.join('::')}\` in this scope`, `Rust does not know a struct called \`${segs.join('::')}\`. Check the spelling, or make it with \`struct\`.`);
    const seen = new Set<string>();
    for (const f of e.fields) {
      const fd = fields!.find(x => x.name === f.name);
      if (!fd) this.err('E0560', f.e.line, `struct \`${segs.join('::')}\` has no field named \`${f.name}\``, `\`${f.name}\` is not a field of \`${segs.join('::')}\`. Its fields are: ${fields!.map(x => x.name).join(', ')}.`);
      if (seen.has(f.name)) this.err('E0062', f.e.line, `field \`${f.name}\` specified more than once`, `You set \`${f.name}\` two times.`);
      seen.add(f.name);
      this.compat(this.rtIn(fd!.ty, sd ? sd.name : segs[0]), this.ex(f.e, 'move', `into field \`${f.name}\``), f.e.line);
    }
    if (e.base) this.ex(e.base, 'borrow');
    else { const miss = fields!.filter(x => !seen.has(x.name)).map(x => `\`${x.name}\``); if (miss.length) this.err('E0063', e.line, `missing field${miss.length > 1 ? 's' : ''} ${miss.join(', ')} in initializer of \`${segs.join('::')}\``, `You must give a value to every field. Missing: ${miss.join(', ')}. Like a circuit board where every pin needs a signal.`); }
    return T(segs[0]);
  }
  ifEx(e: N): Ty | null {
    this.push();
    this.cond(e.c);
    let tt = null as Ty | null, et = null as Ty | null;
    this.branches([() => { tt = this.block(e.then); }, () => { et = e.els ? this.ex(e.els) : UNITT; }]);
    this.pop();
    if (e.els && tt && et && tt.n !== '!' && et.n !== '!' && !this.ok(tt, et) && !this.ok(et, tt))
      this.err('E0308', e.els.line, '`if` and `else` have incompatible types', `The two branches give different types: ${q(tt)} and ${q(et)}. Both must give the same type, like two wires into the same input.`);
    return e.els ? (tt && tt.n !== '!' ? tt : et) : UNITT;
  }
  matchEx(e: N): Ty | null {
    const st = this.ex(e.e, 'borrow');
    const types: (Ty | null)[] = [];
    this.branches(e.arms.map((arm: N) => () => {
      this.push(); this.bindPat(arm.pat, st && st.n === '&' ? null : st);
      if (arm.guard) this.cond(arm.guard);
      types.push(this.ex(arm.body)); this.pop();
    }));
    this.exhaustive(e, st);
    let first: Ty | null = null;
    for (const t of types) {
      if (!t || t.n === '!') continue;
      if (!first) first = t; else if (!this.ok(first, t) && !this.ok(t, first))
        this.err('E0308', e.line, '`match` arms have incompatible types', `The arms give different types: ${q(first)} and ${q(t)}. Every arm must give the same type.`);
    }
    return first;
  }
  exhaustive(e: N, st: Ty | null) {
    const arms: N[] = e.arms.filter((a: N) => !a.guard);
    const alts = (p: N): N[] => (p.t === 'por' ? p.ps.flatMap(alts) : [p]);
    const pats = arms.flatMap(a => alts(a.pat));
    const irrefutable = (p: N): boolean => p.t === 'pwild' || p.t === 'prest' || (p.t === 'pbind' && !(!p.mut && /^[A-Z]/.test(p.name) && (p.name === 'None' || this.p.consts.has(p.name))) && (!p.sub || irrefutable(p.sub))) || (p.t === 'ptuple' && p.ps.every(irrefutable)) || (p.t === 'pref' && irrefutable(p.p));
    if (pats.some(irrefutable)) return;
    const names = new Set<string>(); let enumName: string | undefined;
    for (const p of pats) {
      if (p.t === 'pbind') names.add(p.name);
      else if (p.t === 'ppath' || p.t === 'ptstruct' || p.t === 'pstruct') {
        names.add(p.segs[p.segs.length - 1]);
        if (p.segs.length === 2) enumName = p.segs[0] === 'Self' ? this.owner : p.segs[0];
      }
      else if (p.t === 'ptuple' || p.t === 'pslice') return; // too complex: assume fine
    }
    let all: string[] | undefined;
    const sn = strip(st)?.n;
    const en = enumName ?? (sn && this.p.enums.has(sn) ? sn : undefined);
    if (en && this.p.enums.has(en)) all = this.p.enums.get(en)!.variants.map(v => v.name);
    else if (en === 'Ordering' || [...names].some(n => ['Less', 'Equal', 'Greater'].includes(n))) all = ['Less', 'Equal', 'Greater'];
    else if (names.has('Some') || names.has('None')) all = ['Some', 'None'];
    else if (names.has('Ok') || names.has('Err')) all = ['Ok', 'Err'];
    else if (pats.every(p => p.t === 'plit' && p.e.t === 'bool')) all = ['true', 'false'], pats.forEach(p => names.add(String(p.e.v)));
    if (all) {
      const miss = all.filter(n => !names.has(n));
      if (miss.length) this.err('E0004', e.line, `non-exhaustive patterns: ${miss.map(m => `\`${en ? en + '::' : ''}${m}\``).join(', ')} not covered`,
        `Your \`match\` forgets some cases: ${miss.join(', ')}. Every possible value needs an arm, like a truth table with no missing rows. Add the missing arms or a last arm \`_ => ...\`.`);
      return;
    }
    this.err('E0004', e.line, 'non-exhaustive patterns: `_` not covered', 'Numbers and text have too many values to list. Add a last arm `_ => ...` to catch all the other values, like a default case.');
  }
  loop(e: N, pass: () => void, infinite: boolean) {
    const pre = this.snap();
    const L: Loop = { id: ++this.loopSerial, label: e.label, pass: 1, breaks: [], conts: [] };
    this.loops.push(L); this.dead = false;
    pass();
    const end1 = this.dead ? null : this.snap();
    const carry = [...(end1 ? [end1] : []), ...L.conts];
    let end2: Snap | null = null;
    if (carry.length) {
      this.union([pre, ...carry]); L.pass = 2; this.dead = false;
      pass(); end2 = this.dead ? null : this.snap();
    }
    this.loops.pop();
    const after = [...L.breaks, ...(infinite ? [] : [pre, ...(end1 ? [end1] : []), ...(end2 ? [end2] : [])])];
    e.hasBreak = L.breaks.length > 0;
    if (after.length) { this.union(after); this.dead = false; } else this.dead = true;
  }
  forEx(e: N): Ty | null {
    const it = this.ex(e.it, 'move', 'to the `for` loop');
    let el: Ty | null = null;
    if (it) {
      if (it.n === 'Range') el = it.a[0] ?? null;
      else if ((it.n === 'Vec' || it.n === 'array') && it.a[0] && it.a[0].n !== '_') el = it.a[0];
      else if (isInt(it) || it.n === 'bool' || it.n === 'String') this.err('E0277', e.it.line, `\`${tyStr(it)}\` is not an iterator`, 'A `for` loop needs something to walk through, like a range `0..5` or a list. A single value is not enough.');
    }
    this.loop(e, () => { this.push(); this.bindPat(e.pat, el); this.block(e.body); this.pop(); }, false);
    return UNITT;
  }
  closureEx(e: N): Ty | null {
    const saved = { dead: this.dead, loops: this.loops, ret: this.curRet };
    this.push(); this.loops = []; this.inClosure++;
    const cl = { depth: this.scopes.length - 1, used: new Set<Var>() }; this.closures.push(cl);
    for (const p of e.params) this.bindPat(p.pat, p.ty ? this.rt(p.ty, e.line) : null, true, true);
    this.ex(e.body);
    this.closures.pop(); this.inClosure--; this.pop();
    this.dead = saved.dead; this.loops = saved.loops; this.curRet = saved.ret;
    if (e.move) for (const v of cl.used) if (v.ty && !this.isCopy(v.ty) && !v.moved) v.moved = { line: e.line, to: 'into the closure (`move`)' };
    return T('closure');
  }
  displayOk(t: Ty | null): boolean {
    if (!t) return true;
    switch (t.n) {
      case '&': return this.displayOk(t.a[0]);
      case 'tuple': case 'array': case 'slice': case 'Vec': case 'Option': case 'Result': case 'HashMap': case 'Range': return false;
    }
    return !(this.p.structs.has(t.n) || this.p.enums.has(t.n));
  }
  debugOk(t: Ty | null): boolean {
    if (!t) return true;
    const d = this.p.structs.get(t.n) ?? this.p.enums.get(t.n);
    if (d && !d.derives.has('Debug')) return false;
    return t.a.every(x => this.debugOk(x));
  }
  fmtMac(e: N, start: number) {
    const lit = e.args[start];
    if (!lit || lit.t !== 'str') this.err('error', e.line, 'format argument must be a string literal', 'The first thing inside `println!(...)` must be text in quotes, like `println!("hi {}", x)`.');
    let pieces: Piece[];
    try { pieces = parseFmt(lit.v); } catch (x) { this.err('error', lit.line, (x as Error).message, 'The `{ }` in your text are not paired well. Use `{}` for a value, and `{{` `}}` to print a real brace.'); }
    const rest: N[] = e.args.slice(start + 1);
    const pos = rest.filter(a => a.t !== 'named'), named = new Map<string, N>(rest.filter(a => a.t === 'named').map(a => [a.name, a.e]));
    const tys = pos.map(a => this.ex(a, 'borrow'));
    const nty = new Map<string, Ty | null>(); named.forEach((a, k) => nty.set(k, this.ex(a, 'borrow')));
    const usedPos = new Set<number>(), usedNamed = new Set<string>();
    const note = (a: number | string) => (typeof a === 'number' ? usedPos.add(a) : usedNamed.add(a));
    for (const p of pieces!) {
      if (typeof p === 'string') continue;
      note(p.arg); for (const d of [p.spec.width, p.spec.prec]) if (d && typeof d === 'object') note(d.a);
    }
    const maxPos = Math.max(-1, ...[...usedPos]);
    if (maxPos >= pos.length) this.err('error', e.line, `${maxPos + 1} positional argument${maxPos ? 's' : ''} in format string, but there ${pos.length === 1 ? 'is' : 'are'} ${pos.length} argument${pos.length === 1 ? '' : 's'}`,
      `Your text has ${maxPos + 1} \`{}\` but you gave ${pos.length} value${pos.length === 1 ? '' : 's'}. Each \`{}\` needs one value, like each socket needs one plug.`);
    pos.forEach((_, i) => { if (!usedPos.has(i)) this.err('error', e.line, 'argument never used', `You gave more values than \`{}\` in the text. Add a \`{}\` for it, or remove the extra value.`); });
    for (const k of named.keys()) if (!usedNamed.has(k)) this.err('error', e.line, 'named argument never used', `The name \`${k}\` is not used in the text.`);
    for (const p of pieces!) {
      if (typeof p === 'string') continue;
      let t: Ty | null;
      if (typeof p.arg === 'number') t = tys[p.arg];
      else if (nty.has(p.arg)) t = nty.get(p.arg)!;
      else {
        const v = this.lookup(p.arg);
        if (v) t = this.useVar(v, e, 'borrow', '');
        else if (this.p.consts.has(p.arg)) t = this.rt(this.p.consts.get(p.arg)!.ty);
        else this.unknownName(p.arg, e.line, false);
      }
      const sp = p.spec, tt = t!;
      if (sp.ty === '' && !this.displayOk(tt)) this.err('E0277', e.line, `\`${tyStr(strip(tt))}\` doesn't implement \`std::fmt::Display\``,
        `\`{}\` can only print simple things like numbers and text. \`${tyStr(strip(tt))}\` has no single way to print, like a bus with many wires. Use \`{:?}\` to see it (a struct needs \`#[derive(Debug)]\` above it).`);
      if (sp.ty === '?' && !this.debugOk(tt)) { const n = strip(tt)!.n; this.err('E0277', e.line, `\`${tyStr(strip(tt))}\` doesn't implement \`Debug\``, `To print \`${n}\` with \`{:?}\`, add \`#[derive(Debug)]\` on the line above \`${n}\`. It is like telling the meter how to read this part.`); }
    }
  }
  macEx(e: N): Ty | null {
    const a: N[] = e.args;
    switch (e.name) {
      case 'println': case 'print': case 'eprintln': case 'eprint': if (a.length) this.fmtMac(e, 0); return UNITT;
      case 'format': this.fmtMac(e, 0); return T('String');
      case 'panic': case 'unreachable': case 'todo': case 'unimplemented': if (a.length) this.fmtMac(e, 0); this.dead = true; return T('!');
      case 'vec': { const ts = a.map(x => this.ex(x)); return T('Vec', ts.find(t => t && t.n !== '{int}' && t.n !== '{float}') ?? ts[0] ?? T('_')); }
      case 'assert': case 'debug_assert': this.cond(a[0]); if (a.length > 1) this.fmtMac(e, 1); return UNITT;
      case 'assert_eq': case 'assert_ne': case 'debug_assert_eq': case 'debug_assert_ne': {
        const x = this.ex(a[0], 'borrow'), y = this.ex(a[1], 'borrow');
        if (x && y && !this.ok(x, y) && !this.ok(y, x)) this.mismatch(x, y, e.line);
        if (a.length > 2) this.fmtMac(e, 2); return UNITT;
      }
      case 'matches': { const t = this.ex(a[0], 'borrow'); this.push(); this.bindPat(e.pat, t && t.n === '&' ? null : t); if (e.guard) this.cond(e.guard); this.pop(); return T('bool'); }
    }
    return null;
  }

  // ---------- operators ----------
  binEx(e: N): Ty | null {
    const op: string = e.op;
    const lt = this.ex(e.l, op === '+' ? 'move' : 'borrow'), rt = this.ex(e.r, op === '+' || op === '&&' || op === '||' ? 'move' : 'borrow');
    return this.opType(op, lt, rt, e, false);
  }
  opType(op: string, lt0: Ty | null, rt0: Ty | null, e: N, asg: boolean): Ty | null {
    if (op === '&&' || op === '||') {
      for (const t of [lt0, rt0]) if (t && t.n !== 'bool' && t.n !== '_' && t.n !== '!') this.mismatch(T('bool'), t, e.line);
      return T('bool');
    }
    const lt = strip(lt0), rt = strip(rt0);
    const cmp = ['==', '!=', '<', '>', '<=', '>='].includes(op);
    if (lt && (this.p.structs.has(lt.n) || this.p.enums.has(lt.n))) {
      const d = (this.p.structs.get(lt.n) ?? this.p.enums.get(lt.n))!.derives;
      if (!cmp || !d.has(op === '==' || op === '!=' ? 'PartialEq' : 'PartialOrd'))
        this.err('E0369', e.line, `binary operation \`${op}\` cannot be applied to type \`${lt.n}\``, cmp
          ? `\`${lt.n}\` cannot be compared yet. Put \`#[derive(PartialEq)]\` (and \`PartialOrd\` for \`<\`, \`>\`) above it.`
          : `The operator \`${op}\` does not work on \`${lt.n}\`. Mini Rust only does math on numbers.`);
    }
    if (!lt || !rt || lt.n === '_' || rt.n === '_') return cmp ? T('bool') : lt && isNum(lt) && lt.n !== '{int}' && lt.n !== '{float}' ? lt : null;
    const prim = (t: Ty) => isNum(t) || t.n === 'bool' || t.n === 'char';
    if (cmp) { if (prim(lt) && prim(rt) && !this.ok(lt, rt) && !this.ok(rt, lt)) this.mismatch(lt, rt, e.line); return T('bool'); }
    if (op === '+' && lt.n === 'String') { if (rt0 && !(rt0.n === '&')) this.mismatch(REF(T('str')), rt0, e.line); return T('String'); }
    if (op === '+' && lt0 && lt0.n === '&' && lt.n === 'str') this.err('E0369', e.line, 'cannot add `&str` to `&str`', 'You cannot add two quoted texts with `+`. Make the left one a `String` first: `String::from("a") + "b"`, or use `format!("{}{}", a, b)`.');
    const bit = ['&', '|', '^', '<<', '>>'].includes(op);
    if (lt.n === 'bool' && rt.n === 'bool' && bit) return lt;
    if (!isNum(lt) || !isNum(rt)) {
      if (isNum(lt) || isNum(rt) || lt.n === 'bool' || lt.n === 'char' || lt.n === 'String') this.err('E0277', e.line, this.opMsg(op, lt, rt, asg), `You cannot use \`${op}\` between ${q(lt)} and ${q(rt)}. The two sides must be numbers of the same type.`);
      return null;
    }
    if (op === '<<' || op === '>>') return lt;
    if (isInt(lt) !== isInt(rt)) this.err('E0277', e.line, this.opMsg(op, lt, rt, asg), 'You mixed a whole number with a decimal number. Rust never converts for you, like plugging a 5 V part into a 3.3 V pin. Change one side with `as f64` (or `as i32`).');
    if (!this.ok(lt, rt) && !this.ok(rt, lt)) this.err('E0308', e.line, `mismatched types: expected ${q(lt)}, found ${q(rt)}`, `Both sides of \`${op}\` must have the same type, but one is ${q(lt)} and the other ${q(rt)}. Change one with \`as ${lt.n}\`.`);
    return lt.n.startsWith('{') ? rt : lt;
  }
  opMsg(op: string, l: Ty, r: Ty, asg: boolean): string {
    const L = '`' + tyStr(l).replace('{integer}', '{integer}') + '`', R = '`' + tyStr(r) + '`', a = asg ? '-assign' : '';
    switch (op) {
      case '+': return `cannot add${a} ${R} to ${L}`; case '-': return `cannot subtract${a} ${R} from ${L}`;
      case '*': return `cannot multiply${a} ${L} by ${R}`; case '/': return `cannot divide${a} ${L} by ${R}`;
      case '%': return `cannot calculate the remainder${a} of ${L} divided by ${R}`;
    }
    return `no implementation for \`${tyStr(l)} ${op} ${tyStr(r)}\``;
  }
  assignEx(e: N): Ty | null {
    const op: string = e.op, l: N = e.l;
    const rt = this.ex(e.r, 'move', 'away');
    if (l.t === 'path' && l.segs.length === 1) {
      const v = this.lookup(l.segs[0]);
      if (!v) return this.unknownName(l.segs[0], l.line, false);
      l._t = v.ty;
      if (op === '=') {
        if (!v.mut && !v.deferred) this.assignTwice(v, l);
        if (v.deferred) v.init = true;
        this.compat(v.ty, rt, e.r.line); v.moved = null;
      } else {
        if (!v.init) this.err('E0381', l.line, `used binding \`${v.name}\` isn't initialized`, `\`${v.name}\` has no value yet.`);
        if (v.moved) this.movedErr(v, l, 'use');
        if (!v.mut) this.assignTwice(v, l);
        this.opType(op.slice(0, -1), v.ty, rt, e, true);
      }
      return UNITT;
    }
    const lt = this.ex(l, 'borrow');
    this.needMut(l, 'assign');
    if (op === '=') this.compat(lt, rt, e.r.line); else this.opType(op.slice(0, -1), lt, rt, e, true);
    return UNITT;
  }
  assignTwice(v: Var, l: N): never {
    if (v.param) this.err('E0384', l.line, `cannot assign to immutable argument \`${v.name}\``, `\`${v.name}\` is an input pin: it is fixed when the function starts. To change it, write \`mut ${v.name}\` in the parameter list, or make a new variable with \`let\`.`);
    this.err('E0384', l.line, `cannot assign twice to immutable variable \`${v.name}\``, `\`${v.name}\` is a fixed wire: you set it once with \`let ${v.name} = ...\`. To change it later, write \`let mut ${v.name} = ...\`.`);
  }
}

export function check(p: Program) { new Checker(p).run(); }
