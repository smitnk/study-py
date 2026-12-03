// Tree-walking evaluator.
import { Program, N, Ty, FnDef, EnumDef } from './parser';
import { RustErr, unsupportedErr } from './lexer';
import { V, BITS, FmtErr, deref, parseFmt, render, display, debug, Piece } from './format';

export class Panic { constructor(public msg: string, public line: number, public col: number) {} }
class Brk { constructor(public label: string | undefined, public val: V) {} }
class Cont { constructor(public label?: string) {} }
class Ret { constructor(public val: V) {} }
interface Loc { get(): V; set(v: V): void }

// ---------- value helpers ----------
const I = (v: bigint, ty = ''): V => ({ k: 'int', v, ty });
const F = (v: number): V => ({ k: 'float', v });
const B = (v: boolean): V => ({ k: 'bool', v });
const S = (v: string): V => ({ k: 'str', v });
const CH = (v: string): V => ({ k: 'char', v });
const UNIT: V = { k: 'unit' };
const mkEnum = (en: string, vn: string, vals: V[] = []): V => ({ k: 'enum', en, vn, vals });
const some = (v: V) => mkEnum('Option', 'Some', [v]);
const none = () => mkEnum('Option', 'None');
const okV = (v: V) => mkEnum('Result', 'Ok', [v]);
const errV = (v: V) => mkEnum('Result', 'Err', [v]);
const ordV = (c: number) => mkEnum('Ordering', c < 0 ? 'Less' : c > 0 ? 'Greater' : 'Equal');
const usz = (n: number) => I(BigInt(n), 'usize');
const vec = (v: V[], arr = false): V => ({ k: 'vec', v, arr });
const tup = (v: V[]): V => ({ k: 'tuple', v });
const iter = (items: V[], disp?: string): V => ({ k: 'iter', items, pos: 0, disp });
const native = (f: (a: V[], n: N) => V): V => ({ k: 'native', f });
const SCALAR = new Set(['int', 'float', 'bool', 'char', 'unit', 'fn', 'closure', 'range', 'native']);
const rngCache = new Map<string, [bigint, bigint]>();
function rng(ty: string): [bigint, bigint] {
  let r = rngCache.get(ty);
  if (!r) {
    const [b, s] = BITS[ty || 'i32'];
    r = s ? [-(1n << BigInt(b - 1)), (1n << BigInt(b - 1)) - 1n] : [0n, (1n << BigInt(b)) - 1n];
    rngCache.set(ty, r);
  }
  return r;
}
const wrapTo = (n: bigint, ty: string) => { const [b, s] = BITS[ty || 'i32']; return s ? BigInt.asIntN(b, n) : BigInt.asUintN(b, n); };
const utf8 = (s: string) => new TextEncoder().encode(s);
const blen = (s: string) => (/^[\x00-\x7f]*$/.test(s) ? s.length : utf8(s).length);

function isCopy(v: V): boolean {
  switch (v.k) {
    case 'tuple': return v.v.every(isCopy);
    case 'vec': return v.arr && v.v.every(isCopy);
    case 'struct': return v.def.derives.has('Copy');
    case 'enum': return v.def ? v.def.derives.has('Copy') : v.vals.every(isCopy);
    case 'map': case 'iter': return false;
  }
  return true;
}
function cloneDeep(v: V): V {
  switch (v.k) {
    case 'tuple': return { ...v, v: v.v.map(cloneDeep) };
    case 'vec': return { ...v, v: v.v.map(cloneDeep) };
    case 'struct': { const f: Record<string, V> = {}; for (const k in v.f) f[k] = cloneDeep(v.f[k]); return { ...v, f }; }
    case 'enum': return { ...v, vals: v.vals.map(cloneDeep) };
    case 'map': { const m = new Map<string, V[]>(); for (const [k, [a, b]] of v.m) m.set(k, [cloneDeep(a), cloneDeep(b)]); return { ...v, m }; }
    case 'str': return { ...v };
    case 'iter': return { ...v, items: v.items.slice() };
  }
  return v;
}
const AGG = new Set(['tuple', 'vec', 'struct', 'enum']);
const copyIfCopy = (v: V): V => (AGG.has(v.k) && isCopy(v) ? cloneDeep(v) : v);

function eqV(a: V, b: V): boolean {
  a = deref(a); b = deref(b);
  switch (a.k) {
    case 'int': case 'float': case 'bool': case 'char': case 'str': return a.v === b.v;
    case 'unit': return true;
    case 'tuple': case 'vec': return a.v.length === b.v.length && a.v.every((x: V, i: number) => eqV(x, b.v[i]));
    case 'struct': return Object.keys(a.f).every(k => eqV(a.f[k], b.f[k]));
    case 'enum': return a.vn === b.vn && a.vals.every((x: V, i: number) => eqV(x, b.vals[i]));
    case 'map': return a.m.size === b.m.size && [...a.m].every(([k, [, x]]) => b.m.has(k) && eqV(x, b.m.get(k)![1]));
  }
  return a === b;
}
// -1/0/1, or NaN when unordered
function cmpV(a: V, b: V): number {
  a = deref(a); b = deref(b);
  switch (a.k) {
    case 'int': case 'char': case 'str': case 'bool': return a.v < b.v ? -1 : a.v > b.v ? 1 : 0;
    case 'float': return a.v < b.v ? -1 : a.v > b.v ? 1 : a.v === b.v ? 0 : NaN;
    case 'tuple': case 'vec': {
      for (let i = 0; i < Math.min(a.v.length, b.v.length); i++) { const c = cmpV(a.v[i], b.v[i]); if (c !== 0) return c; }
      return Math.sign(a.v.length - b.v.length);
    }
    case 'struct': { for (const k of Object.keys(a.f)) { const c = cmpV(a.f[k], b.f[k]); if (c !== 0) return c; } return 0; }
    case 'enum': {
      const order = (x: V) => x.def ? (x.def as EnumDef).variants.findIndex(q => q.name === x.vn) : x.vn === 'None' || x.vn === 'Err' || x.vn === 'Less' ? 0 : x.vn === 'Equal' ? 1 : x.vn === 'Greater' ? 2 : 1;
      const d = order(a) - order(b); if (d) return Math.sign(d);
      for (let i = 0; i < a.vals.length; i++) { const c = cmpV(a.vals[i], b.vals[i]); if (c !== 0) return c; }
      return 0;
    }
  }
  return 0;
}
function keyStr(v: V): string {
  v = deref(v);
  switch (v.k) {
    case 'int': return 'i' + v.v; case 'str': return 's' + v.v; case 'char': return 'c' + v.v; case 'bool': return 'b' + v.v; case 'unit': return '()';
    case 'tuple': return '(' + v.v.map(keyStr).join(',') + ')';
    case 'vec': return '[' + v.v.map(keyStr).join(',') + ']';
    case 'enum': return v.vn + '(' + v.vals.map(keyStr).join(',') + ')';
    case 'struct': return v.name + '{' + Object.values(v.f).map((x) => keyStr(x as V)).join(',') + '}';
  }
  throw new RustErr('E0277', 0, `the trait bound \`${v.k}: Hash\` is not satisfied`, 'This type cannot be used as a HashMap key.');
}
function assignInto(t: V, nv: V) {
  nv = deref(nv);
  switch (t.k) {
    case 'vec': t.v = nv.v; t.arr = nv.arr; break;
    case 'struct': t.f = nv.f; t.name = nv.name; t.def = nv.def; break;
    case 'enum': t.en = nv.en; t.vn = nv.vn; t.vals = nv.vals; t.names = nv.names; t.def = nv.def; break;
    case 'tuple': t.v = nv.v; break;
    case 'str': t.v = nv.v; break;
    case 'map': t.m = nv.m; break;
    default: throw new Error('cannot assign through this reference');
  }
}

class Env {
  m = new Map<string, { v: V; mr?: boolean }>();
  constructor(public p?: Env) {}
  get(n: string) { for (let e: Env | undefined = this; e; e = e.p) { const s = e.m.get(n); if (s) return s; } return undefined; }
  def(n: string, v: V) { const s = { v, mr: false }; this.m.set(n, s); return s; }
}

const OPNAME: Record<string, string> = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide', '%': 'calculate the remainder', '<<': 'shift left', '>>': 'shift right' };
const PRIMS = new Set([...Object.keys(BITS), 'f64', 'f32', 'char', 'bool', 'str', 'String']);
const STEP = new RustErr('steps', 0, 'Program ran too long (infinite loop?)', 'The program ran too long (maybe an infinite loop). Like a circuit that never reaches a stable state. Check that your loop has a way to stop.');

export class Interp {
  out = ''; steps = 0; depth = 0; owner: string | undefined;
  consts = new Map<string, V>();
  constructor(public p: Program, public max: number) {}

  run() {
    const main = this.p.fns.get('main')!;
    const r = this.callFn(main, [], undefined, main.body);
    if (r.k === 'enum' && r.vn === 'Err') throw new RustErr('Err', main.line, `Error: ${debug(r.vals[0])}`, 'main returned an `Err`, so the program stopped with an error.');
  }
  panic(msg: string, n: { line: number; col: number }): never { throw new Panic(msg, n.line, n.col); }
  print(s: string) { this.out += s; if (this.out.length > 2_000_000) throw new RustErr('steps', 0, 'Program printed too much', 'The program printed too much text (maybe an infinite loop).'); }

  // ---------- functions ----------
  callFn(def: FnDef, args: V[], selfV: V | undefined, node: N): V {
    this.tick();
    if (++this.depth > 1500) throw new RangeError('depth');
    const env = new Env(); const saved = this.owner; this.owner = def.owner;
    if (def.self) env.def('self', def.self === 'val' || def.self === 'mutval' ? copyIfCopy(selfV!) : selfV!).mr = def.self === 'mut';
    def.params.forEach((p, i) => {
      this.match(p.pat, this.coerce(args[i], p.ty), env, false);
      if (p.pat.t === 'pbind' && p.ty.n === '&' && p.ty.mut) env.get(p.pat.name)!.mr = true;
    });
    let r: V;
    try { r = this.block(def.body, env, def.ret); }
    catch (x) { if (x instanceof Ret) r = x.val; else throw x; }
    finally { this.depth--; this.owner = saved; }
    void node;
    return def.ret ? this.coerce(r, def.ret) : r;
  }
  callClosure(f: V, args: V[]): V {
    const env = new Env(f.env);
    this.tick();
    f.params.forEach((p: { pat: N }, i: number) => this.match(p.pat, args[i], env, false));
    try { return this.ev(f.body, env); } catch (x) { if (x instanceof Ret) return x.val; throw x; }
  }
  callV(f: V, args: V[], node: N, hint?: Ty): V {
    f = deref(f);
    switch (f.k) {
      case 'fn': return this.callFn(f.def, args, undefined, node);
      case 'closure': return this.callClosure(f, args);
      case 'native': return f.f(args, node, hint);
    }
    throw new RustErr('E0618', node.line, `expected function, found \`${f.k}\``, 'This value is not a function.');
  }
  coerce(v: V, ty?: Ty): V {
    if (!ty) return v;
    if (ty.n === '&') return this.coerce(v, ty.a[0]);
    switch (v.k) {
      case 'int': return !v.ty && BITS[ty.n] ? I(v.v, ty.n) : v;
      case 'vec': {
        const el = ty.a[0]; if (!el || !v.v.length) return v;
        const f = v.v[0];
        if (f.k === 'int' ? !f.ty && !!BITS[el.n] : AGG.has(f.k)) v.v = v.v.map((x: V) => this.coerce(x, el));
        return v;
      }
      case 'tuple': if (ty.n === 'tuple') v.v = v.v.map((x: V, i: number) => this.coerce(x, ty.a[i])); return v;
      case 'enum':
        if (v.en === 'Option' && ty.n === 'Option' && v.vals.length) v.vals[0] = this.coerce(v.vals[0], ty.a[0]);
        else if (v.en === 'Result' && ty.n === 'Result' && v.vals.length) v.vals[0] = this.coerce(v.vals[0], ty.a[v.vn === 'Ok' ? 0 : 1]);
        return v;
    }
    return v;
  }

  // ---------- blocks & statements ----------
  block(b: N, parent: Env, hint?: Ty): V {
    const env = new Env(parent);
    for (const s of b.stmts) { if (++this.steps > this.max) throw STEP; s.t === 'let' ? this.let(s, env) : this.ev(s.e, env); }
    if (b.tail) this.tick();
    return b.tail ? this.ev(b.tail, env, hint) : UNIT;
  }
  let(s: N, env: Env) {
    if (!s.init) { if (s.pat.t === 'pbind') env.def(s.pat.name, UNIT); return; }
    let v = this.ev(s.init, env, s.ty);
    if (s.ty) v = this.coerce(v, s.ty);
    if (s.els) { if (!this.match(s.pat, v, env, false)) { this.ev(s.els, env); throw new Error('let-else did not diverge'); } return; }
    this.match(s.pat, v, env, false);
    if (s.pat.t === 'pbind' && ((s.init.t === 'ref' && s.init.mut) || (s.ty?.n === '&' && s.ty.mut))) env.get(s.pat.name)!.mr = true;
  }

  // ---------- patterns ----------
  constLike(name: string): V | undefined {
    if (name === 'None') return none();
    if (this.p.consts.has(name)) return this.constVal(name);
    const sd = this.p.structs.get(name); if (sd && sd.kind === 'unit') return { k: 'struct', name, def: sd, f: {} };
    return undefined;
  }
  match(p: N, v: V, env: Env, mm: boolean, loc?: Loc): boolean {
    switch (p.t) {
      case 'pwild': case 'prest': return true;
      case 'pbind': {
        if (!p.sub && !p.mut && /^[A-Z]/.test(p.name)) { const c = this.constLike(p.name); if (c) return eqV(v, c); }
        if (p.sub && !this.match(p.sub, v, env, mm, loc)) return false;
        const raw = v;
        env.def(p.name, mm && loc && SCALAR.has(raw.k) ? { k: 'ref', auto: true, get: loc.get, set: loc.set } : mm ? raw : copyIfCopy(raw));
        return true;
      }
      case 'plit': { const lit = (p.c ??= this.ev(p.e, env)); return eqV(v, lit); }
      case 'prange': {
        const x = deref(v), lo = p.lo && this.ev(p.lo, env), hi = p.hi && this.ev(p.hi, env);
        return (!lo || cmpV(x, lo) >= 0) && (!hi || (p.incl ? cmpV(x, hi) <= 0 : cmpV(x, hi) < 0));
      }
      case 'pref': return this.match(p.p, v.k === 'ref' ? v.get() : v, env, false);
      case 'por': return p.ps.some((q: N) => this.match(q, v, env, mm, loc));
      case 'ppath': {
        const x = deref(v), last = p.segs[p.segs.length - 1];
        if (x.k === 'enum') return x.vn === last;
        const c = this.constLike(last); return c ? eqV(x, c) : false;
      }
      case 'ptuple': case 'ptstruct': case 'pslice': case 'pstruct': return this.matchAgg(p, deref(v), env, mm);
    }
    throw new Error('bad pattern ' + p.t);
  }
  matchSeq(ps: N[], items: V[], env: Env, mm: boolean, set: (i: number, v: V) => void, sliceWrap = false): boolean {
    const ri = ps.findIndex(q => q.t === 'prest' || (q.t === 'pbind' && q.sub?.t === 'prest'));
    if (ri < 0 && ps.length !== items.length) return false;
    if (ri >= 0 && items.length < ps.length - 1) return false;
    for (let i = 0; i < ps.length; i++) {
      if (i === ri) {
        if (ps[i].t === 'pbind') env.def(ps[i].name, sliceWrap ? vec(items.slice(i, items.length - (ps.length - 1 - i))) : UNIT);
        continue;
      }
      const j = ri >= 0 && i > ri ? items.length - (ps.length - i) : i;
      if (!this.match(ps[i], items[j], env, mm, mm ? { get: () => items[j], set: (x: V) => set(j, x) } : undefined)) return false;
    }
    return true;
  }
  matchAgg(p: N, x: V, env: Env, mm: boolean): boolean {
    const last = p.segs?.[p.segs.length - 1];
    switch (p.t) {
      case 'ptuple': return x.k === 'tuple' && this.matchSeq(p.ps, x.v, env, mm, (i, v) => { x.v[i] = v; });
      case 'pslice': return x.k === 'vec' && this.matchSeq(p.ps, x.v, env, mm, (i, v) => { x.v[i] = v; }, true);
      case 'ptstruct':
        if (x.k === 'enum') return x.vn === last && this.matchSeq(p.ps, x.vals, env, mm, (i, v) => { x.vals[i] = v; });
        if (x.k === 'struct') return (x.name === last || last === 'Self') && this.matchSeq(p.ps, Object.keys(x.f).map(k => x.f[k]), env, mm, (i, v) => { x.f[Object.keys(x.f)[i]] = v; });
        return false;
      case 'pstruct': {
        const get = (n: string): [V, (v: V) => void] | undefined => {
          if (x.k === 'struct') return n in x.f ? [x.f[n], v => { x.f[n] = v; }] : undefined;
          if (x.k === 'enum' && x.vn === last && x.names) { const i = x.names.indexOf(n); return i >= 0 ? [x.vals[i], v => { x.vals[i] = v; }] : undefined; }
          return undefined;
        };
        if (x.k === 'enum' && x.vn !== last) return false;
        for (const f of p.fields) {
          const g = get(f.name); if (!g) return false;
          if (!this.match(f.p, g[0], env, mm, mm ? { get: () => get(f.name)![0], set: g[1] } : undefined)) return false;
        }
        return true;
      }
    }
    return false;
  }
  isMutScrut(e: N, env: Env): boolean {
    if (e.t === 'ref') return e.mut;
    if (e.t === 'path' && e.segs.length === 1) return !!env.get(e.segs[0])?.mr;
    if (e.t === 'mcall') return ['iter_mut', 'get_mut', 'as_mut', 'last_mut', 'first_mut', 'values_mut'].includes(e.name);
    return false;
  }

  // ---------- expressions ----------
  tick() { if (++this.steps > this.max) throw STEP; }
  ev(e: N, env: Env, hint?: Ty): V {
    switch (e.t) {
      case 'int': return (e.c ??= I(e.v, e.suf ?? ''));
      case 'float': return (e.c ??= F(e.v));
      case 'str': return S(e.v);
      case 'char': return CH(e.v);
      case 'bool': return B(e.v);
      case 'path': case 'field': case 'index': return copyIfCopy(this.evP(e, env));
      case 'tuple': return e.es.length ? tup(e.es.map((x: N) => this.ev(x, env))) : UNIT;
      case 'array': return vec(e.es.map((x: N) => this.ev(x, env)), true);
      case 'repeat': return this.repeat(e, env);
      case 'un': return this.unary(e, env);
      case 'ref': return this.refOf(e, env);
      case 'bin': return this.bin(e, env);
      case 'assign': return this.assign(e, env);
      case 'as': return this.cast(deref(this.ev(e.e, env)), e.ty, e);
      case 'call': return this.call(e, env, hint);
      case 'mcall': return this.mcall(e, env, hint);
      case 'try': return this.tryOp(e, env, hint);
      case 'range': return { k: 'range', lo: e.lo && deref(this.ev(e.lo, env)), hi: e.hi && deref(this.ev(e.hi, env)), incl: e.incl };
      case 'slit': return this.slit(e, env);
      case 'block': return this.block(e, env, hint);
      case 'if': return this.ifE(e, env, hint);
      case 'letc': { const sv = this.evP(e.e, env); return B(this.match(e.pat, sv, env, this.isMutScrut(e.e, env))); }
      case 'match': return this.matchE(e, env, hint);
      case 'while': return this.whileE(e, env);
      case 'loop': return this.loopE(e, env);
      case 'for': return this.forE(e, env);
      case 'break': throw new Brk(e.label, e.e ? this.ev(e.e, env) : UNIT);
      case 'continue': throw new Cont(e.label);
      case 'return': throw new Ret(e.e ? this.ev(e.e, env) : UNIT);
      case 'closure': return { k: 'closure', params: e.params, body: e.body, env };
      case 'mac': return this.mac(e, env);
    }
    throw new Error('cannot evaluate ' + e.t);
  }
  // evaluate a place-like expression without copying (aliases aggregates)
  evP(e: N, env: Env): V {
    switch (e.t) {
      case 'path': return this.path(e, env);
      case 'field': return this.fieldOf(deref(this.evP(e.e, env)), e);
      case 'index': return this.indexOf(deref(this.evP(e.e, env)), deref(this.ev(e.i, env)), e);
      case 'un': if (e.op === '*') { const r = this.evP(e.e, env); return r.k === 'ref' ? r.get() : r; } break;
    }
    return this.ev(e, env);
  }
  evRaw(e: N, env: Env): V { // like evP but keeps (auto) refs un-dereferenced
    if (e.t === 'path' && e.segs.length === 1) { const s = env.get(e.segs[0]); if (s) return s.v; }
    return this.evP(e, env);
  }
  path(e: N, env: Env): V {
    const segs: string[] = e.segs;
    if (segs.length === 1) {
      const n = segs[0], s = env.get(n);
      if (s) return s.v.auto ? s.v.get() : s.v;
      if (this.p.consts.has(n)) return this.constVal(n);
      const f = this.p.fns.get(n); if (f) return { k: 'fn', def: f };
      if (n === 'None') return none();
      if ((n === 'max' || n === 'min') && this.p.uses.has(n)) return this.assoc(['cmp', n], e);
      if (n === 'Some') return native(a => some(a[0]));
      if (n === 'Ok') return native(a => okV(a[0]));
      if (n === 'Err') return native(a => errV(a[0]));
      const sd = this.p.structs.get(n === 'Self' ? this.owner! : n);
      if (sd) return sd.kind === 'unit' ? { k: 'struct', name: sd.name, def: sd, f: {} } : native(a => this.mkStruct(sd.name, a));
      throw new RustErr('E0425', e.line, `cannot find value \`${n}\` in this scope`, `The name \`${n}\` is not known here.`);
    }
    return this.assoc(segs.map(s => (s === 'Self' && this.owner ? this.owner : s)), e);
  }
  mkStruct(name: string, vals: V[]): V {
    const def = this.p.structs.get(name)!; const f: Record<string, V> = {};
    def.fields.forEach((fd, i) => { f[fd.name] = this.coerce(vals[i], fd.ty); });
    return { k: 'struct', name, def, f };
  }
  mkVariant(def: EnumDef, vn: string, vals: V[]): V {
    const vd = def.variants.find(x => x.name === vn)!;
    return { k: 'enum', en: def.name, vn, vals: vals.map((x, i) => this.coerce(x, vd.fields[i]?.ty)), def, names: vd.kind === 'named' ? vd.fields.map(x => x.name) : undefined };
  }
  constVal(n: string): V {
    let v = this.consts.get(n);
    if (!v) { const c = this.p.consts.get(n)!; v = this.coerce(this.ev(c.e, new Env(), c.ty), c.ty); this.consts.set(n, v); }
    return cloneDeep(v);
  }
  assoc(segs: string[], e: N): V {
    if (segs[0] === 'std' || segs[0] === 'core') segs = segs.slice(-2);
    const [a, b] = segs.length >= 2 ? segs.slice(-2) : segs;
    const ed = this.p.enums.get(a);
    if (ed) {
      const vd = ed.variants.find(x => x.name === b);
      if (vd) return vd.kind === 'unit' ? this.mkVariant(ed, b, []) : native(args => this.mkVariant(ed, b, args));
    }
    const m = this.p.impls.get(a)?.get(b); if (m) return { k: 'fn', def: m };
    if (a === 'Ordering' && ['Less', 'Equal', 'Greater'].includes(b)) return mkEnum('Ordering', b);
    if (BITS[a]) {
      const [lo, hi] = rng(a);
      if (b === 'MAX') return I(hi, a); if (b === 'MIN') return I(lo, a); if (b === 'BITS') return I(BigInt(BITS[a][0]), 'u32');
      if (b === 'from' || b === 'try_from') return native(x => { const v = deref(x[0]); const n = v.k === 'int' ? v.v : v.k === 'char' ? BigInt(v.v.codePointAt(0)) : BigInt(+v.v);
        if (b === 'from') return I(n, a); return n >= lo && n <= hi ? okV(I(n, a)) : errV({ k: 'err', dbg: 'TryFromIntError(())', disp: 'out of range integral type conversion attempted' }); });
    }
    if (a === 'f64' || a === 'f32' || a === 'consts') {
      const K: Record<string, number> = { MAX: Number.MAX_VALUE, MIN: -Number.MAX_VALUE, EPSILON: Number.EPSILON, INFINITY: Infinity, NEG_INFINITY: -Infinity, NAN: NaN, MIN_POSITIVE: 2.2250738585072014e-308,
        PI: Math.PI, E: Math.E, TAU: 2 * Math.PI, SQRT_2: Math.SQRT2, LN_2: Math.LN2, LN_10: Math.LN10, FRAC_PI_2: Math.PI / 2, FRAC_PI_3: Math.PI / 3, FRAC_PI_4: Math.PI / 4, FRAC_PI_6: Math.PI / 6 };
      if (b in K) return F(K[b]);
      if (b === 'from') return native(x => F(Number(deref(x[0]).v)));
    }
    if (a === 'char') {
      if (b === 'from_u32') return native(x => { const n = Number(deref(x[0]).v); return n >= 0 && n <= 0x10ffff && !(n >= 0xd800 && n < 0xe000) ? some(CH(String.fromCodePoint(n))) : none(); });
      if (b === 'from') return native(x => CH(String.fromCodePoint(Number(deref(x[0]).v))));
      if (b === 'from_digit') return native(x => { const d = Number(deref(x[0]).v), r = Number(deref(x[1]).v); return d < r ? some(CH(d.toString(r))) : none(); });
    }
    if (a === 'String') {
      if (b === 'new' || b === 'with_capacity') return native(() => S(''));
      if (b === 'from') return native(x => S(display(x[0])));
    }
    if (a === 'Vec') {
      if (b === 'new' || b === 'with_capacity') return native(() => vec([]));
      if (b === 'from') return native(x => { const v = deref(x[0]); return v.k === 'str' ? vec([...v.v].map(CH)) : vec(v.v.map(cloneDeep)); });
    }
    if (a === 'HashMap' && (b === 'new' || b === 'with_capacity')) return native(() => ({ k: 'map', m: new Map() }));
    if (a === 'cmp' && (b === 'max' || b === 'min')) return native(x => b === 'max' ? (cmpV(x[0], x[1]) > 0 ? x[0] : x[1]) : (cmpV(x[0], x[1]) <= 0 ? x[0] : x[1]));
    if (a === 'mem') {
      if (b === 'swap') return native(x => { const t = cloneDeep(deref(x[0])); this.setThrough(x[0], deref(x[1])); this.setThrough(x[1], t); return UNIT; });
      if (b === 'replace') return native(x => { const t = cloneDeep(deref(x[0])); this.setThrough(x[0], deref(x[1])); return t; });
      if (b === 'take') return native(x => { const t = cloneDeep(deref(x[0])); this.setThrough(x[0], t.k === 'vec' ? vec([]) : t.k === 'str' ? S('') : t.k === 'int' ? I(0n, t.ty) : t.k === 'enum' ? none() : t); return t; });
    }
    if (a === 'Option' || a === 'Result') { /* Option::Some etc. */
      if (b === 'Some') return native(x => some(x[0])); if (b === 'None') return none(); if (b === 'Ok') return native(x => okV(x[0])); if (b === 'Err') return native(x => errV(x[0]));
    }
    if (PRIMS.has(a) || a === 'Vec' || a === 'Option') return native((x, n) => this.callMethod(x[0], b, x.slice(1), n)); // e.g. f64::sqrt(x), i32::pow(2, 3)
    throw new RustErr('E0599', e.line, `no function or associated item named \`${b}\` found for \`${a}\``, `\`${a}::${b}\` does not exist.`);
  }
  setThrough(target: V, nv: V) { if (target.k === 'ref') target.set(nv); else assignInto(target, nv); }

  fieldOf(b: V, e: N): V {
    if (b.k === 'struct' && e.name in b.f) return b.f[e.name];
    if (b.k === 'tuple') return b.v[+e.name];
    throw new RustErr('E0609', e.line, `no field \`${e.name}\` on type \`${b.k === 'struct' ? b.name : b.k}\``, `There is no field \`${e.name}\` here.`);
  }
  indexOf(b: V, i: V, e: N): V {
    if (b.k === 'vec') {
      if (i.k === 'range') { const [s, t] = this.sliceBounds(i, b.v.length, e); return vec(b.v.slice(s, t)); }
      const n = Number(i.v);
      if (i.v >= BigInt(b.v.length)) this.panic(`index out of bounds: the len is ${b.v.length} but the index is ${i.v}`, e);
      return b.v[n];
    }
    if (b.k === 'str' && i.k === 'range') {
      const bytes = utf8(b.v); const [s, t] = this.sliceBounds(i, bytes.length, e, true, b.v);
      return S(new TextDecoder().decode(bytes.slice(s, t)));
    }
    if (b.k === 'map') { const r = b.m.get(keyStr(i)); if (!r) this.panic('key not found in map', e); return r![1]; }
    throw new RustErr('E0608', e.line, `cannot index into a value of type \`${b.k}\``, 'This value cannot be indexed with `[ ]`.');
  }
  sliceBounds(r: V, len: number, e: N, str = false, s = ''): [number, number] {
    const lo = r.lo ? Number(r.lo.v) : 0, hi = r.hi ? Number(r.hi.v) + (r.incl ? 1 : 0) : len;
    if (str && (lo > len || hi > len)) this.panic(`byte index ${Math.max(lo, hi)} is out of bounds of \`${s}\``, e);
    if (lo > hi) this.panic(`slice index starts at ${lo} but ends at ${hi}`, e);
    if (hi > len) this.panic(`range end index ${hi} out of range for slice of length ${len}`, e);
    return [lo, hi];
  }
  repeat(e: N, env: Env): V {
    const v = this.ev(e.e, env), n = Number(deref(this.ev(e.n, env)).v);
    return vec(Array.from({ length: n }, () => cloneDeep(v)), !e.vec);
  }
  place(e: N, env: Env): Loc {
    switch (e.t) {
      case 'path': { const s = env.get(e.segs[0]); if (s) return { get: () => s.v, set: v => { s.v = v; } }; break; }
      case 'field': {
        const b = deref(this.evP(e.e, env));
        if (b.k === 'struct') return { get: () => this.fieldOf(b, e), set: v => { b.f[e.name] = v; } };
        return { get: () => b.v[+e.name], set: v => { b.v[+e.name] = v; } };
      }
      case 'index': {
        const b = deref(this.evP(e.e, env)), i = deref(this.ev(e.i, env));
        if (b.k === 'map') return { get: () => this.indexOf(b, i, e), set: v => { b.m.get(keyStr(i))![1] = v; } };
        const el = this.indexOf(b, i, e); void el; // bounds check
        return { get: () => b.v[Number(i.v)], set: v => { b.v[Number(i.v)] = v; } };
      }
      case 'un': if (e.op === '*') {
        const r = this.evRaw(e.e, env);
        if (r.k === 'ref') return { get: r.get, set: r.set };
        return { get: () => r, set: v => assignInto(r, v) };
      }
    }
    const t = this.ev(e, env); return { get: () => t, set: () => {} };
  }
  refOf(e: N, env: Env): V {
    if (!e.mut) return this.evP(e.e, env);
    const pl = this.place(e.e, env), cur = pl.get();
    return cur.k === 'ref' ? cur : SCALAR.has(cur.k) ? { k: 'ref', get: pl.get, set: pl.set } : cur;
  }
  unary(e: N, env: Env): V {
    if (e.op === '*') { const r = this.evP(e.e, env); return copyIfCopy(r.k === 'ref' ? r.get() : r); }
    const v = deref(this.ev(e.e, env));
    if (e.op === '-') {
      if (v.k === 'float') return F(-v.v);
      if (v.v === rng(v.ty)[0] && BITS[v.ty || 'i32'][1]) this.panic('attempt to negate with overflow', e);
      return I(-(v.v as bigint), v.ty);
    }
    if (v.k === 'bool') return B(!v.v);
    const [b, s] = BITS[v.ty || 'i32']; const x: bigint = v.v; return I(s ? ~x : (1n << BigInt(b)) - 1n - x, v.ty);
  }
  bin(e: N, env: Env): V {
    const op: string = e.op;
    if (op === '&&') return deref(this.ev(e.l, env)).v ? deref(this.ev(e.r, env)) : B(false);
    if (op === '||') return deref(this.ev(e.l, env)).v ? B(true) : deref(this.ev(e.r, env));
    const a = deref(this.ev(e.l, env)), b = deref(this.ev(e.r, env));
    switch (op) {
      case '==': return B(eqV(a, b)); case '!=': return B(!eqV(a, b));
      case '<': return B(cmpV(a, b) < 0); case '>': return B(cmpV(a, b) > 0);
      case '<=': return B(cmpV(a, b) <= 0); case '>=': return B(cmpV(a, b) >= 0);
    }
    return this.arith(op, a, b, e);
  }
  arith(op: string, a: V, b: V, n: { line: number; col: number }): V {
    if (a.k === 'int' && b.k === 'int') {
      const ty = a.ty || b.ty, [lo, hi] = rng(ty), x: bigint = a.v, y: bigint = b.v;
      let r: bigint;
      switch (op) {
        case '+': r = x + y; break; case '-': r = x - y; break; case '*': r = x * y; break;
        case '/': if (y === 0n) this.panic('attempt to divide by zero', n); r = x / y; break;
        case '%': if (y === 0n) this.panic('attempt to calculate the remainder with a divisor of zero', n); r = x % y; if (x === lo && y === -1n && lo < 0n) this.panic('attempt to calculate the remainder with overflow', n); break;
        case '&': return I(x & y, ty); case '|': return I(x | y, ty); case '^': return I(x ^ y, ty);
        case '<<': case '>>': {
          const bits = BITS[a.ty || 'i32'][0];
          if (y < 0n || y >= BigInt(bits)) this.panic(`attempt to shift ${op === '<<' ? 'left' : 'right'} with overflow`, n);
          return I(op === '<<' ? wrapTo(x << y, a.ty) : x >> y, a.ty);
        }
        default: throw new Error('bad int op ' + op);
      }
      if (r < lo || r > hi) this.panic(`attempt to ${OPNAME[op]} with overflow`, n);
      return I(r, ty);
    }
    if (a.k === 'float') {
      const x = a.v, y = b.v;
      switch (op) { case '+': return F(x + y); case '-': return F(x - y); case '*': return F(x * y); case '/': return F(x / y); case '%': return F(x % y); }
    }
    if (a.k === 'bool') { switch (op) { case '&': return B(a.v && b.v); case '|': return B(a.v || b.v); case '^': return B(a.v !== b.v); } }
    if (a.k === 'str' && op === '+') return S(a.v + b.v);
    throw new RustErr('E0369', n.line, `cannot apply \`${op}\` to these values`, `The operator \`${op}\` does not work on these types.`);
  }
  assign(e: N, env: Env): V {
    const rhs = this.ev(e.r, env);
    const pl = this.place(e.l, env);
    if (e.op === '=') { pl.set(e.l.t === 'path' ? rhs : rhs); return UNIT; }
    const cur = deref(pl.get()), r = deref(rhs), op = e.op.slice(0, -1);
    if (cur.k === 'str' && op === '+') { cur.v += r.v; return UNIT; }
    const nv = this.arith(op, cur, r, e);
    const t = pl.get(); if (t.k === 'ref') t.set(nv); else pl.set(nv);
    return UNIT;
  }
  cast(v: V, ty: Ty, n: N): V {
    const t = ty.n;
    if (BITS[t]) {
      switch (v.k) {
        case 'int': return I(wrapTo(v.v, t), t);
        case 'float': {
          if (Number.isNaN(v.v)) return I(0n, t);
          const [lo, hi] = rng(t);
          if (v.v === Infinity) return I(hi, t); if (v.v === -Infinity) return I(lo, t);
          const x = BigInt(Math.trunc(v.v)); return I(x < lo ? lo : x > hi ? hi : x, t);
        }
        case 'bool': return I(v.v ? 1n : 0n, t);
        case 'char': return I(wrapTo(BigInt(v.v.codePointAt(0)), t), t);
        case 'enum': {
          const def = v.def as EnumDef; let d = 0n;
          for (const x of def.variants) { if (x.disc) d = deref(this.ev(x.disc, new Env())).v; if (x.name === v.vn) break; d += 1n; }
          return I(wrapTo(d, t), t);
        }
      }
    }
    if (t === 'f64' || t === 'f32') { const x = v.k === 'int' ? Number(v.v) : v.v; return F(t === 'f32' ? Math.fround(x) : x); }
    if (t === 'char') return CH(String.fromCodePoint(Number(v.v)));
    if (t === 'bool') return v;
    void n; return v;
  }

  // ---------- control flow ----------
  ifE(e: N, env: Env, hint?: Ty): V {
    const cenv = new Env(env);
    if (deref(this.ev(e.c, cenv)).v) return this.block(e.then, cenv, hint);
    return e.els ? this.ev(e.els, env, hint) : UNIT;
  }
  matchE(e: N, env: Env, hint?: Ty): V {
    const sv = e.e.t === 'mcall' ? this.ev(e.e, env, hint && (BITS[hint.n] || hint.n === 'f64') ? { n: 'Result', a: [hint] } : undefined) : this.evP(e.e, env), mm = this.isMutScrut(e.e, env);
    for (const arm of e.arms) {
      const aenv = new Env(env);
      if (this.match(arm.pat, sv, aenv, mm) && (!arm.guard || deref(this.ev(arm.guard, aenv)).v)) return this.ev(arm.body, aenv, hint);
    }
    throw new RustErr('E0004', e.line, 'non-exhaustive patterns', 'No match arm fits this value.');
  }
  // run a loop body; returns the Brk if the loop should stop
  body(e: N, env: Env): Brk | null {
    try { this.block(e.body, env); }
    catch (x) {
      if (x instanceof Cont && (!x.label || x.label === e.label)) return null;
      if (x instanceof Brk && (!x.label || x.label === e.label)) return x;
      throw x;
    }
    return null;
  }
  whileE(e: N, env: Env): V {
    for (;;) {
      this.tick();
      const cenv = new Env(env);
      if (!deref(this.ev(e.c, cenv)).v) return UNIT;
      if (this.body(e, cenv)) return UNIT;
    }
  }
  loopE(e: N, env: Env): V {
    for (;;) { this.tick(); const b = this.body(e, env); if (b) return b.val; }
  }
  forE(e: N, env: Env): V {
    const mut = e.it.t === 'ref' && e.it.mut;
    const src = deref(this.ev(e.it, env));
    for (const x of mut ? this.itemsMut(src) : this.iterate(src)) {
      this.tick();
      const lenv = new Env(env);
      this.match(e.pat, x, lenv, false);
      if (this.body(e, lenv)) break;
    }
    return UNIT;
  }
  *rangeGen(r: V): Generator<V> {
    if (r.lo.k === 'char') { const hi = r.hi.v.codePointAt(0) + (r.incl ? 1 : 0); for (let c = r.lo.v.codePointAt(0); c < hi; c++) yield CH(String.fromCodePoint(c)); return; }
    const ty = r.lo.ty || (r.hi && r.hi.ty) || '';
    if (!r.hi) { for (let i = r.lo.v; ; i++) yield I(i, ty); }
    const hi = r.incl ? r.hi.v + 1n : r.hi.v;
    for (let i = r.lo.v; i < hi; i++) yield I(i, ty);
  }
  iterate(v: V): Iterable<V> {
    switch (v.k) {
      case 'range': return this.rangeGen(v);
      case 'vec': return v.v.slice();
      case 'iter': { const r = v.items.slice(v.pos); v.pos = v.items.length; return r; }
      case 'map': return [...v.m.values()].map(([k, x]) => tup([k, x]));
      case 'enum': if (v.en === 'Option') return v.vals;
    }
    throw new RustErr('E0277', 0, `\`${v.k}\` is not an iterator`, 'This value cannot be used in a `for` loop.');
  }
  items(v: V): V[] { return Array.isArray(v) ? v : [...this.iterate(v)]; }
  itemsMut(v: V): V[] {
    const ref = (get: () => V, set: (x: V) => void): V => { const c = get(); return SCALAR.has(c.k) ? { k: 'ref', get, set } : c; };
    if (v.k === 'vec') return v.v.map((_: V, i: number) => ref(() => v.v[i], x => { v.v[i] = x; }));
    if (v.k === 'map') return [...v.m.values()].map(ent => tup([ent[0], ref(() => ent[1], x => { ent[1] = x; })]));
    return this.items(v);
  }
  tryOp(e: N, env: Env, hint?: Ty): V {
    const v = deref(this.ev(e.e, env, hint ? { n: 'Result', a: [hint] } : undefined));
    if (v.k === 'enum') {
      if (v.vn === 'Some' || v.vn === 'Ok') return v.vals[0];
      if (v.vn === 'None') throw new Ret(none());
      if (v.vn === 'Err') throw new Ret(errV(v.vals[0]));
    }
    throw new RustErr('E0277', e.line, 'the `?` operator can only be applied to `Option` or `Result`', 'Use `?` only on an `Option` or a `Result`.');
  }
  slit(e: N, env: Env): V {
    const segs: string[] = e.segs.map((s: string) => (s === 'Self' && this.owner ? this.owner : s));
    const vals = new Map<string, V>();
    for (const f of e.fields) vals.set(f.name, this.ev(f.e, env));
    const base = e.base ? deref(this.ev(e.base, env)) : undefined;
    const sd = segs.length === 1 ? this.p.structs.get(segs[0]) : undefined;
    if (sd) {
      const f: Record<string, V> = {};
      for (const fd of sd.fields) f[fd.name] = this.coerce(vals.has(fd.name) ? vals.get(fd.name)! : cloneDeep(base!.f[fd.name]), fd.ty);
      return { k: 'struct', name: sd.name, def: sd, f };
    }
    const ed = this.p.enums.get(segs[0])!, vd = ed.variants.find(x => x.name === segs[1])!;
    return this.mkVariant(ed, vd.name, vd.fields.map(fd => vals.get(fd.name)!));
  }
  call(e: N, env: Env, hint?: Ty): V {
    const f = e.f.t === 'path' ? this.path(e.f, env) : deref(this.ev(e.f, env));
    const ph = f.k === 'fn' ? f.def.params : undefined;
    const args = e.args.map((a: N, i: number) => this.ev(a, env, ph?.[i]?.ty));
    return this.callV(f, args, e, hint);
  }
  mcall(e: N, env: Env, hint?: Ty): V {
    const wrap = ['unwrap', 'expect', 'unwrap_or', 'unwrap_or_else', 'unwrap_or_default'].includes(e.name) && hint ? { n: 'Result', a: [hint] } : undefined;
    const recv = e.recv.t === 'path' || e.recv.t === 'field' || e.recv.t === 'index' || e.recv.t === 'un' ? this.evP(e.recv, env) : this.ev(e.recv, env, wrap);
    const args = e.args.map((a: N) => this.ev(a, env));
    return this.callMethod(recv, e.name, args, e, hint, e.targs);
  }

  // ---------- macros ----------
  fmt(e: N, env: Env, start: number): string {
    const lit = e.args[start];
    if (!lit && e.args.length === start) return '';
    if (!lit || lit.t !== 'str') throw new RustErr('error', e.line, 'format argument must be a string literal', 'The first thing inside `println!(...)` must be text in quotes.');
    const pieces: Piece[] = (lit.pieces ??= parseFmt(lit.v));
    const pos: V[] = [], named = new Map<string, V>();
    for (const a of e.args.slice(start + 1)) a.t === 'named' ? named.set(a.name, this.evP(a.e, env)) : pos.push(this.evP(a, env));
    try {
      return render(pieces, pos, n => {
        if (named.has(n)) return named.get(n)!;
        const s = env.get(n); if (s) return s.v.auto ? s.v.get() : s.v;
        if (this.p.consts.has(n)) return this.constVal(n);
        throw new RustErr('E0425', e.line, `cannot find value \`${n}\` in this scope`, `The name \`${n}\` is not known here.`);
      });
    } catch (x) {
      if (x instanceof FmtErr) throw new RustErr(x.code, e.line, x.msg, x.simple, x.code === 'unsupported');
      throw x;
    }
  }
  mac(e: N, env: Env): V {
    const a: N[] = e.args;
    switch (e.name) {
      case 'println': this.print(this.fmt(e, env, 0) + '\n'); return UNIT;
      case 'print': this.print(this.fmt(e, env, 0)); return UNIT;
      case 'eprintln': case 'eprint': this.fmt(e, env, 0); return UNIT;
      case 'format': return S(this.fmt(e, env, 0));
      case 'vec': return vec(a.map(x => this.ev(x, env)));
      case 'panic': this.panic(a.length ? this.fmt(e, env, 0) : 'explicit panic', e);
      case 'unreachable': this.panic('internal error: entered unreachable code' + (a.length ? ': ' + this.fmt(e, env, 0) : ''), e);
      case 'todo': this.panic('not yet implemented' + (a.length ? ': ' + this.fmt(e, env, 0) : ''), e);
      case 'unimplemented': this.panic('not implemented' + (a.length ? ': ' + this.fmt(e, env, 0) : ''), e);
      case 'assert': case 'debug_assert':
        if (!deref(this.ev(a[0], env)).v) this.panic(a.length > 1 ? this.fmt(e, env, 1) : `assertion failed: ${e.text}`, e);
        return UNIT;
      case 'assert_eq': case 'assert_ne': case 'debug_assert_eq': case 'debug_assert_ne': {
        const l = this.ev(a[0], env), r = this.ev(a[1], env), want = !e.name.endsWith('ne');
        if (eqV(l, r) !== want) {
          const op = want ? '==' : '!=';
          this.panic(`assertion \`left ${op} right\` failed${a.length > 2 ? ': ' + this.fmt(e, env, 2) : ''}\n  left: ${debug(l)}\n right: ${debug(r)}`, e);
        }
        return UNIT;
      }
      case 'matches': { const aenv = new Env(env); return B(this.match(e.pat, this.ev(a[0], env), aenv, false) && (!e.guard || !!deref(this.ev(e.guard, aenv)).v)); }
    }
    throw unsupportedErr(`${e.name}!`, e.line);
  }

  // ---------- methods ----------
  callMethod(recvRaw: V, name: string, args: V[], node: N, hint?: Ty, targs?: Ty[]): V {
    const r = deref(recvRaw);
    if (r.k === 'struct' || (r.k === 'enum' && r.def)) {
      const m = this.p.impls.get(r.k === 'struct' ? r.name : r.en)?.get(name);
      if (m) return this.callFn(m, args, r, node);
    }
    let res: V | undefined;
    switch (r.k) {
      case 'int': res = this.intM(r, name, args, node); break;
      case 'float': res = this.floatM(r, name, args); break;
      case 'char': res = this.charM(r, name, args); break;
      case 'str': res = this.strM(r, name, args, node, hint, targs); break;
      case 'vec': res = this.vecM(r, name, args, node); break;
      case 'map': res = this.mapM(r, name, args, node); break;
      case 'entry': res = this.entryM(r, name, args, node); break;
      case 'bool': if (name === 'then') res = deref(r).v ? some(this.callV(args[0], [], node)) : none(); else if (name === 'then_some') res = r.v ? some(args[0]) : none(); break;
      case 'range': res = this.rangeM(r, name, args); break;
      case 'enum':
        res = r.en === 'Option' ? this.optM(r, name, args, node, hint) : r.en === 'Result' ? this.resM(r, name, args, node, hint) : r.en === 'Ordering' ? this.ordM(r, name, args, node) : undefined; break;
    }
    if (!res && (r.k === 'iter' || r.k === 'range')) res = this.iterM(r, name, args, node, hint, targs);
    if (!res) res = this.anyM(r, name, args, node, hint);
    if (res) return res;
    if (r.k === 'struct' || r.k === 'enum') throw new RustErr('E0599', node.line, `no method named \`${name}\` found for \`${r.k === 'struct' ? r.name : r.en}\``, `\`${name}\` is not a method of this type.`);
    throw unsupportedErr(`.${name}()`, node.line);
  }
  anyM(r: V, name: string, a: V[], node: N, hint?: Ty): V | undefined {
    switch (name) {
      case 'clone': case 'to_owned': case 'cloned': case 'copied': return cloneDeep(r);
      case 'to_string': try { return S(display(r)); } catch (x) { if (x instanceof FmtErr) throw new RustErr(x.code, node.line, x.msg, x.simple); throw x; }
      case 'eq': return B(eqV(r, a[0])); case 'ne': return B(!eqV(r, a[0]));
      case 'lt': return B(cmpV(r, a[0]) < 0); case 'le': return B(cmpV(r, a[0]) <= 0); case 'gt': return B(cmpV(r, a[0]) > 0); case 'ge': return B(cmpV(r, a[0]) >= 0);
      case 'cmp': return ordV(cmpV(r, a[0]));
      case 'partial_cmp': { const c = cmpV(r, a[0]); return Number.isNaN(c) ? none() : some(ordV(c)); }
      case 'min': return cmpV(r, a[0]) <= 0 ? r : deref(a[0]);
      case 'max': return cmpV(r, a[0]) > 0 ? r : deref(a[0]);
      case 'into': case 'try_into': {
        let v = r;
        if (hint && BITS[hint.n] && r.k === 'int') v = I(r.v, hint.n); else if (hint && hint.n === 'f64' && r.k === 'int') v = F(Number(r.v)); else if (r.k === 'str') v = S(r.v);
        return name === 'into' ? v : okV(v);
      }
      case 'as_ref': case 'as_mut': case 'borrow': case 'borrow_mut': case 'by_ref': case 'as_slice': case 'as_str': case 'into_iter_': return r;
    }
    return undefined;
  }
  intM(r: V, name: string, a: V[], n: N): V | undefined {
    const x: bigint = r.v, ty: string = r.ty, [lo, hi] = rng(ty);
    const y = (): bigint => deref(a[0]).v;
    const chk = (v: bigint, what: string) => { if (v < lo || v > hi) this.panic(`attempt to ${what} with overflow`, n); return I(v, ty); };
    const opt = (v: bigint | null) => (v === null || v < lo || v > hi ? none() : some(I(v, ty)));
    switch (name) {
      case 'abs': return chk(x < 0n ? -x : x, 'negate');
      case 'pow': return chk(x ** BigInt(Math.min(Number(y()), 4096)), 'multiply');
      case 'signum': return I(x > 0n ? 1n : x < 0n ? -1n : 0n, ty);
      case 'is_positive': return B(x > 0n); case 'is_negative': return B(x < 0n);
      case 'min': return y() < x ? deref(a[0]).ty ? deref(a[0]) : I(y(), ty) : r;
      case 'max': return y() > x ? deref(a[0]).ty ? deref(a[0]) : I(y(), ty) : r;
      case 'clamp': return x < y() ? I(y(), ty) : x > deref(a[1]).v ? I(deref(a[1]).v, ty) : r;
      case 'rem_euclid': { if (y() === 0n) this.panic('attempt to calculate the remainder with a divisor of zero', n); let m = x % y(); if (m < 0n) m += y() < 0n ? -y() : y(); return I(m, ty); }
      case 'div_euclid': { if (y() === 0n) this.panic('attempt to divide by zero', n); let q = x / y(); if (x % y() < 0n) q += y() > 0n ? -1n : 1n; return I(q, ty); }
      case 'abs_diff': return I(x > y() ? x - y() : y() - x, ty.replace('i', 'u'));
      case 'checked_add': return opt(x + y()); case 'checked_sub': return opt(x - y()); case 'checked_mul': return opt(x * y());
      case 'checked_div': return y() === 0n ? none() : opt(x / y()); case 'checked_rem': return y() === 0n ? none() : opt(x % y());
      case 'checked_pow': return opt(x ** y());
      case 'wrapping_add': return I(wrapTo(x + y(), ty), ty); case 'wrapping_sub': return I(wrapTo(x - y(), ty), ty); case 'wrapping_mul': return I(wrapTo(x * y(), ty), ty);
      case 'saturating_add': case 'saturating_sub': case 'saturating_mul': { const v = name === 'saturating_add' ? x + y() : name === 'saturating_sub' ? x - y() : x * y(); return I(v < lo ? lo : v > hi ? hi : v, ty); }
      case 'overflowing_add': { const v = x + y(); return tup([I(wrapTo(v, ty), ty), B(v < lo || v > hi)]); }
      case 'count_ones': { let v = x < 0n ? x + (1n << BigInt(BITS[ty || 'i32'][0])) : x, c = 0n; while (v) { c += v & 1n; v >>= 1n; } return I(c, 'u32'); }
      case 'leading_zeros': { const b = BITS[ty || 'i32'][0]; const v = x < 0n ? x + (1n << BigInt(b)) : x; return I(BigInt(b - (v ? v.toString(2).length : 0)), 'u32'); }
      case 'trailing_zeros': { if (x === 0n) return I(BigInt(BITS[ty || 'i32'][0]), 'u32'); let c = 0n, v = x; while (!(v & 1n)) { v >>= 1n; c++; } return I(c, 'u32'); }
      case 'is_power_of_two': return B(x > 0n && (x & (x - 1n)) === 0n);
      case 'isqrt': return I(BigInt(Math.floor(Math.sqrt(Number(x)))), ty);
      case 'to_string': return S(x.toString());
    }
    return undefined;
  }
  floatM(r: V, name: string, a: V[]): V | undefined {
    const x: number = r.v, y = () => Number(deref(a[0]).v);
    const m1: Record<string, (v: number) => number> = { sqrt: Math.sqrt, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, trunc: Math.trunc, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
      sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, ln: Math.log, log10: Math.log10, log2: Math.log2, exp: Math.exp, cbrt: Math.cbrt, recip: v => 1 / v, fract: v => v - Math.trunc(v),
      to_degrees: v => v * 180 / Math.PI, to_radians: v => v * Math.PI / 180, round: v => Math.sign(v) * Math.round(Math.abs(v)), exp2: v => 2 ** v, signum: v => (Number.isNaN(v) ? v : Object.is(v, -0) || v < 0 ? -1 : 1) };
    if (m1[name] && a.length === 0) return F(m1[name](x));
    switch (name) {
      case 'powi': case 'powf': return F(x ** y());
      case 'log': return F(Math.log(x) / Math.log(y()));
      case 'atan2': return F(Math.atan2(x, y())); case 'hypot': return F(Math.hypot(x, y()));
      case 'min': return F(Number.isNaN(x) ? y() : Math.min(x, y())); case 'max': return F(Number.isNaN(x) ? y() : Math.max(x, y()));
      case 'clamp': return F(Math.min(Math.max(x, y()), Number(deref(a[1]).v)));
      case 'mul_add': return F(x * y() + Number(deref(a[1]).v));
      case 'is_nan': return B(Number.isNaN(x)); case 'is_finite': return B(Number.isFinite(x)); case 'is_infinite': return B(Math.abs(x) === Infinity);
      case 'is_sign_negative': return B(x < 0 || Object.is(x, -0)); case 'is_sign_positive': return B(!(x < 0 || Object.is(x, -0)));
      case 'total_cmp': return ordV(x < y() ? -1 : x > y() ? 1 : 0);
      case 'abs_sub': return F(Math.max(x - y(), 0));
    }
    return undefined;
  }
  charM(r: V, name: string, a: V[]): V | undefined {
    const c: string = r.v;
    switch (name) {
      case 'is_alphabetic': return B(/\p{L}/u.test(c)); case 'is_numeric': return B(/\p{N}/u.test(c)); case 'is_alphanumeric': return B(/[\p{L}\p{N}]/u.test(c));
      case 'is_whitespace': return B(/\s/.test(c)); case 'is_uppercase': return B(/\p{Lu}/u.test(c)); case 'is_lowercase': return B(/\p{Ll}/u.test(c));
      case 'is_ascii_digit': return B(/[0-9]/.test(c)); case 'is_ascii_alphabetic': return B(/[A-Za-z]/.test(c)); case 'is_ascii_alphanumeric': return B(/[A-Za-z0-9]/.test(c));
      case 'is_ascii_uppercase': return B(/[A-Z]/.test(c)); case 'is_ascii_lowercase': return B(/[a-z]/.test(c)); case 'is_ascii_punctuation': return B(/[!-\/:-@\[-`{-~]/.test(c));
      case 'is_ascii_whitespace': return B(/[ \t\n\r\f]/.test(c)); case 'is_ascii': return B(c.charCodeAt(0) < 128);
      case 'is_digit': return B(!Number.isNaN(parseInt(c, Number(deref(a[0]).v))));
      case 'to_ascii_uppercase': return CH(/[a-z]/.test(c) ? c.toUpperCase() : c); case 'to_ascii_lowercase': return CH(/[A-Z]/.test(c) ? c.toLowerCase() : c);
      case 'to_uppercase': return iter([...c.toUpperCase()].map(CH), c.toUpperCase()); case 'to_lowercase': return iter([...c.toLowerCase()].map(CH), c.toLowerCase());
      case 'to_digit': { const d = parseInt(c, Number(deref(a[0]).v)); return Number.isNaN(d) || !/[0-9a-zA-Z]/.test(c) ? none() : some(I(BigInt(d), 'u32')); }
      case 'len_utf8': return usz(blen(c));
      case 'eq_ignore_ascii_case': return B(c.toLowerCase() === deref(a[0]).v.toLowerCase());
    }
    return undefined;
  }
  parse(s: string, t: string, n: N): V {
    const perr = (kind: string, disp: string, cls = 'ParseIntError') => errV({ k: 'err', dbg: `${cls} { kind: ${kind} }`, disp });
    if (BITS[t]) {
      if (s === '') return perr('Empty', 'cannot parse integer from empty string');
      if (!/^[+-]?\d+$/.test(s) || (s[0] === '-' && !BITS[t][1])) return perr('InvalidDigit', 'invalid digit found in string');
      const v = BigInt(s), [lo, hi] = rng(t);
      return v > hi ? perr('PosOverflow', 'number too large to fit in target type') : v < lo ? perr('NegOverflow', 'number too small to fit in target type') : okV(I(v, t));
    }
    if (t === 'f64' || t === 'f32') {
      if (s === '') return perr('Empty', 'cannot parse float from empty string', 'ParseFloatError');
      if (!/^[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?|inf|infinity|nan)$/i.test(s)) return perr('Invalid', 'invalid float literal', 'ParseFloatError');
      return okV(F(/inf/i.test(s) ? (s[0] === '-' ? -Infinity : Infinity) : /nan/i.test(s) ? NaN : Number(s)));
    }
    if (t === 'bool') return s === 'true' || s === 'false' ? okV(B(s === 'true')) : errV({ k: 'err', dbg: 'ParseBoolError', disp: 'provided string was not `true` or `false`' });
    if (t === 'char') return [...s].length === 1 ? okV(CH(s)) : errV({ k: 'err', dbg: 'CharTryFromError(())', disp: 'too many characters in string' });
    if (t === 'String') return okV(S(s));
    if (/^[+-]?\d+$/.test(s)) return okV(I(BigInt(s)));
    if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return okV(F(Number(s)));
    void n; return perr('InvalidDigit', 'invalid digit found in string');
  }
  patArg(p: V): (s: string) => { i: number; len: number } | null {
    p = deref(p);
    if (p.k === 'closure') return s => { for (let i = 0; i < s.length; i++) if (this.callClosure(p, [CH(s[i])]).v) return { i, len: 1 }; return null; };
    const needle: string = p.v; return s => { const i = s.indexOf(needle); return i < 0 ? null : { i, len: needle.length }; };
  }
  strM(r: V, name: string, a: V[], n: N, hint?: Ty, targs?: Ty[]): V | undefined {
    const s: string = r.v, sa = (i = 0): string => deref(a[i]).v;
    switch (name) {
      case 'len': return usz(blen(s)); case 'is_empty': return B(s === '');
      case 'push': r.v += sa(); return UNIT; case 'push_str': r.v += sa(); return UNIT; case 'clear': r.v = ''; return UNIT;
      case 'pop': { const c = [...s]; const l = c.pop(); r.v = c.join(''); return l === undefined ? none() : some(CH(l)); }
      case 'insert': case 'insert_str': { const i = this.byteIdx(s, Number(deref(a[0]).v), n); r.v = s.slice(0, i) + sa(1) + s.slice(i); return UNIT; }
      case 'remove': { const c = [...s]; const i = Number(deref(a[0]).v); if (i >= c.length) this.panic('cannot remove a char from the end of a string', n); const [x] = c.splice(i, 1); r.v = c.join(''); return CH(x); }
      case 'truncate': r.v = [...s].slice(0, Number(deref(a[0]).v)).join(''); return UNIT;
      case 'to_uppercase': return S(s.toUpperCase()); case 'to_lowercase': return S(s.toLowerCase());
      case 'to_ascii_uppercase': return S(s.replace(/[a-z]/g, c => c.toUpperCase())); case 'to_ascii_lowercase': return S(s.replace(/[A-Z]/g, c => c.toLowerCase()));
      case 'trim': return S(s.trim()); case 'trim_start': return S(s.trimStart()); case 'trim_end': return S(s.trimEnd());
      case 'trim_matches': case 'trim_start_matches': case 'trim_end_matches': {
        const p = deref(a[0]); let t = s; const ok = (c: string) => p.k === 'closure' ? !!this.callClosure(p, [CH(c)]).v : c === p.v;
        if (name !== 'trim_end_matches') while (t && ok(t[0])) t = t.slice(1);
        if (name !== 'trim_start_matches') while (t && ok(t[t.length - 1])) t = t.slice(0, -1);
        return S(t);
      }
      case 'contains': return B(deref(a[0]).k === 'closure' ? [...s].some(c => this.callClosure(deref(a[0]), [CH(c)]).v) : s.includes(sa()));
      case 'starts_with': return B(s.startsWith(sa())); case 'ends_with': return B(s.endsWith(sa()));
      case 'find': { const m = this.patArg(a[0])(s); return m ? some(usz(blen(s.slice(0, m.i)))) : none(); }
      case 'rfind': { const i = s.lastIndexOf(sa()); return i < 0 ? none() : some(usz(blen(s.slice(0, i)))); }
      case 'replace': return S(s.split(sa()).join(sa(1)));
      case 'repeat': return S(s.repeat(Number(deref(a[0]).v)));
      case 'chars': return iter([...s].map(CH)); case 'bytes': case 'as_bytes': case 'into_bytes': { const b = [...utf8(s)].map(x => I(BigInt(x), 'u8')); return name === 'bytes' ? iter(b) : vec(b); }
      case 'char_indices': { let o = 0; return iter([...s].map(c => { const t = tup([usz(o), CH(c)]); o += blen(c); return t; })); }
      case 'lines': return iter(s.split(/\r?\n/).filter((l, i, arr) => !(i === arr.length - 1 && l === '')).map(S));
      case 'split_whitespace': return iter(s.split(/\s+/).filter(Boolean).map(S));
      case 'split': { const p = deref(a[0]); return iter(p.k === 'closure' ? s.split('').reduce((acc: string[], c) => { this.callClosure(p, [CH(c)]).v ? acc.push('') : (acc[acc.length - 1] += c); return acc; }, ['']).map(S) : s.split(p.v).map(S)); }
      case 'split_once': { const i = s.indexOf(sa()); return i < 0 ? none() : some(tup([S(s.slice(0, i)), S(s.slice(i + sa().length))])); }
      case 'strip_prefix': return s.startsWith(sa()) ? some(S(s.slice(sa().length))) : none();
      case 'strip_suffix': return s.endsWith(sa()) ? some(S(s.slice(0, s.length - sa().length))) : none();
      case 'eq_ignore_ascii_case': return B(s.toLowerCase() === sa().toLowerCase());
      case 'is_char_boundary': return B(true);
      case 'parse': {
        const t = targs?.[0]?.n ?? (hint?.n === 'Result' ? hint.a[0]?.n : hint?.n) ?? '';
        return this.parse(s, t, n);
      }
    }
    return undefined;
  }
  byteIdx(s: string, byte: number, n: N): number {
    if (/^[\x00-\x7f]*$/.test(s)) { if (byte > s.length) this.panic(`byte index ${byte} is out of bounds of \`${s}\``, n); return byte; }
    let o = 0, i = 0; for (const c of s) { if (o >= byte) break; o += blen(c); i += c.length; } return i;
  }
  vecM(r: V, name: string, a: V[], n: N): V | undefined {
    const v: V[] = r.v, num = (i = 0) => Number(deref(a[i]).v);
    const refAt = (i: number): V => { const c = v[i]; return SCALAR.has(c.k) ? { k: 'ref', get: () => v[i], set: (x: V) => { v[i] = x; } } : c; };
    switch (name) {
      case 'len': return usz(v.length); case 'is_empty': return B(!v.length); case 'capacity': return usz(v.length);
      case 'push': v.push(a[0]); return UNIT;
      case 'pop': return v.length ? some(v.pop()!) : none();
      case 'clear': v.length = 0; return UNIT;
      case 'insert': { const i = num(); if (i > v.length) this.panic(`insertion index (is ${i}) should be <= len (is ${v.length})`, n); v.splice(i, 0, a[1]); return UNIT; }
      case 'remove': { const i = num(); if (i >= v.length) this.panic(`removal index (is ${i}) should be < len (is ${v.length})`, n); return v.splice(i, 1)[0]; }
      case 'swap_remove': { const i = num(); if (i >= v.length) this.panic(`swap_remove index (is ${i}) should be < len (is ${v.length})`, n); const x = v[i]; v[i] = v[v.length - 1]; v.pop(); return x; }
      case 'truncate': v.length = Math.min(v.length, num()); return UNIT;
      case 'resize': { const k = num(); while (v.length > k) v.pop(); while (v.length < k) v.push(cloneDeep(a[1])); return UNIT; }
      case 'fill': for (let i = 0; i < v.length; i++) v[i] = cloneDeep(a[0]); return UNIT;
      case 'swap': { const i = num(), j = num(1); for (const k of [i, j]) if (k >= v.length) this.panic(`index out of bounds: the len is ${v.length} but the index is ${k}`, n); [v[i], v[j]] = [v[j], v[i]]; return UNIT; }
      case 'reverse': v.reverse(); return UNIT;
      case 'sort': case 'sort_unstable': v.sort((x, y) => cmpV(x, y)); return UNIT;
      case 'sort_by': case 'sort_unstable_by': v.sort((x, y) => { const o = deref(this.callV(a[0], [x, y], n)); return o.vn === 'Less' ? -1 : o.vn === 'Greater' ? 1 : 0; }); return UNIT;
      case 'sort_by_key': case 'sort_unstable_by_key': { const keys = new Map(v.map(x => [x, this.callV(a[0], [x], n)])); v.sort((x, y) => cmpV(keys.get(x)!, keys.get(y)!)); return UNIT; }
      case 'dedup': for (let i = v.length - 1; i > 0; i--) if (eqV(v[i], v[i - 1])) v.splice(i, 1); return UNIT;
      case 'retain': r.v = v.filter(x => deref(this.callV(a[0], [x], n)).v); return UNIT;
      case 'extend': case 'extend_from_slice': for (const x of this.iterate(deref(a[0]))) v.push(cloneDeep(deref(x))); return UNIT;
      case 'append': { const o = deref(a[0]); v.push(...o.v); o.v = []; return UNIT; }
      case 'contains': return B(v.some(x => eqV(x, a[0])));
      case 'first': return v.length ? some(v[0]) : none(); case 'last': return v.length ? some(v[v.length - 1]) : none();
      case 'first_mut': return v.length ? some(refAt(0)) : none(); case 'last_mut': return v.length ? some(refAt(v.length - 1)) : none();
      case 'get': { const i = deref(a[0]); if (i.k === 'range') { const lo = i.lo ? Number(i.lo.v) : 0, hi = i.hi ? Number(i.hi.v) + (i.incl ? 1 : 0) : v.length; return lo <= hi && hi <= v.length ? some(vec(v.slice(lo, hi))) : none(); } return i.v < BigInt(v.length) ? some(v[Number(i.v)]) : none(); }
      case 'get_mut': return num() < v.length ? some(refAt(num())) : none();
      case 'to_vec': case 'into_vec': return cloneDeep({ ...r, arr: false });
      case 'join': return S(v.map(x => display(x)).join(deref(a[0]).v));
      case 'concat': return v.length && deref(v[0]).k === 'str' ? S(v.map(x => deref(x).v).join('')) : vec(v.flatMap(x => deref(x).v));
      case 'iter': case 'into_iter': return iter(v.slice());
      case 'iter_mut': return iter(this.itemsMut(r));
      case 'windows': { const k = num(), o: V[] = []; for (let i = 0; i + k <= v.length; i++) o.push(vec(v.slice(i, i + k))); return iter(o); }
      case 'chunks': { const k = num(), o: V[] = []; for (let i = 0; i < v.length; i += k) o.push(vec(v.slice(i, i + k))); return iter(o); }
      case 'split_at': { const k = num(); return tup([vec(v.slice(0, k)), vec(v.slice(k))]); }
      case 'binary_search': { let lo = 0, hi = v.length; while (lo < hi) { const m = (lo + hi) >> 1, c = cmpV(v[m], a[0]); if (c === 0) return okV(usz(m)); c < 0 ? (lo = m + 1) : (hi = m); } return errV(usz(lo)); }
      case 'starts_with': { const o = deref(a[0]).v as V[]; return B(o.length <= v.length && o.every((x, i) => eqV(x, v[i]))); }
    }
    return undefined;
  }
  mapM(r: V, name: string, a: V[], n: N): V | undefined {
    const m: Map<string, V[]> = r.m;
    switch (name) {
      case 'insert': { const k = keyStr(a[0]), old = m.get(k); if (old) { const o = old[1]; old[1] = a[1]; return some(o); } m.set(k, [deref(a[0]), a[1]]); return none(); }
      case 'get': { const e = m.get(keyStr(a[0])); return e ? some(e[1]) : none(); }
      case 'get_mut': { const e = m.get(keyStr(a[0])); return e ? some(SCALAR.has(e[1].k) ? { k: 'ref', get: () => e[1], set: (x: V) => { e[1] = x; } } : e[1]) : none(); }
      case 'contains_key': return B(m.has(keyStr(a[0])));
      case 'remove': { const k = keyStr(a[0]), e = m.get(k); m.delete(k); return e ? some(e[1]) : none(); }
      case 'len': return usz(m.size); case 'is_empty': return B(!m.size); case 'clear': m.clear(); return UNIT;
      case 'keys': return iter([...m.values()].map(e => e[0])); case 'values': return iter([...m.values()].map(e => e[1]));
      case 'values_mut': return iter(this.itemsMut(r).map(t => t.v[1]));
      case 'iter': case 'into_iter': return iter([...m.values()].map(e => tup([e[0], e[1]])));
      case 'iter_mut': return iter(this.itemsMut(r));
      case 'entry': return { k: 'entry', m, key: keyStr(a[0]), kv: deref(a[0]) };
      case 'extend': for (const t of this.iterate(deref(a[0]))) m.set(keyStr(t.v[0]), [t.v[0], t.v[1]]); return UNIT;
    }
    void n; return undefined;
  }
  entryM(r: V, name: string, a: V[], n: N): V | undefined {
    const m: Map<string, V[]> = r.m;
    const slot = (): V => { const e = m.get(r.key)!; return SCALAR.has(e[1].k) ? { k: 'ref', get: () => e[1], set: (x: V) => { e[1] = x; } } : e[1]; };
    switch (name) {
      case 'or_insert': if (!m.has(r.key)) m.set(r.key, [r.kv, a[0]]); return slot();
      case 'or_insert_with': if (!m.has(r.key)) m.set(r.key, [r.kv, this.callV(a[0], [], n)]); return slot();
      case 'or_default': if (!m.has(r.key)) m.set(r.key, [r.kv, I(0n)]); return slot();
      case 'and_modify': if (m.has(r.key)) this.callV(a[0], [slot()], n); return r;
    }
    return undefined;
  }
  rangeM(r: V, name: string, a: V[]): V | undefined {
    switch (name) {
      case 'contains': { const x = deref(a[0]); return B((!r.lo || cmpV(x, r.lo) >= 0) && (!r.hi || (r.incl ? cmpV(x, r.hi) <= 0 : cmpV(x, r.hi) < 0))); }
      case 'is_empty': return B(!(r.incl ? r.lo.v <= r.hi.v : r.lo.v < r.hi.v));
      case 'len': return usz(Math.max(0, Number(r.hi.v - r.lo.v) + (r.incl ? 1 : 0)));
    }
    return undefined;
  }
  optM(r: V, name: string, a: V[], n: N, hint?: Ty): V | undefined {
    const has = r.vn === 'Some', x = r.vals[0];
    const call = (f: V, ...args: V[]) => this.callV(f, args, n);
    switch (name) {
      case 'is_some': return B(has); case 'is_none': return B(!has);
      case 'is_some_and': return B(has && !!deref(call(a[0], x)).v);
      case 'unwrap': if (!has) this.panic('called `Option::unwrap()` on a `None` value', n); return x;
      case 'expect': if (!has) this.panic(deref(a[0]).v, n); return x;
      case 'unwrap_or': return has ? x : a[0];
      case 'unwrap_or_else': return has ? x : call(a[0]);
      case 'unwrap_or_default': return has ? x : hint?.n === 'String' ? S('') : hint?.n === 'f64' ? F(0) : hint?.n === 'Vec' ? vec([]) : I(0n, hint && BITS[hint.n] ? hint.n : '');
      case 'map': return has ? some(call(a[0], x)) : r;
      case 'and_then': return has ? call(a[0], x) : r;
      case 'map_or': return has ? call(a[1], x) : a[0];
      case 'filter': return has && deref(call(a[0], x)).v ? r : none();
      case 'ok_or': return has ? okV(x) : errV(a[0]);
      case 'ok_or_else': return has ? okV(x) : errV(call(a[0]));
      case 'or': return has ? r : a[0];
      case 'or_else': return has ? r : call(a[0]);
      case 'take': { const old = { ...r, vals: r.vals }; assignInto(r, none()); return old; }
      case 'replace': { const old = { ...r, vals: r.vals }; assignInto(r, some(a[0])); return old; }
      case 'insert': assignInto(r, some(a[0])); return r.vals[0];
      case 'get_or_insert_with': if (!has) assignInto(r, some(call(a[0]))); return r.vals[0];
      case 'iter': case 'into_iter': return iter(r.vals.slice());
      case 'as_mut': case 'as_ref': case 'as_deref': return r;
      case 'cloned': case 'copied': return has ? some(cloneDeep(x)) : r;
      case 'zip': { const o = deref(a[0]); return has && o.vn === 'Some' ? some(tup([x, o.vals[0]])) : none(); }
    }
    return undefined;
  }
  resM(r: V, name: string, a: V[], n: N, hint?: Ty): V | undefined {
    const good = r.vn === 'Ok', x = r.vals[0];
    const call = (f: V, ...args: V[]) => this.callV(f, args, n);
    switch (name) {
      case 'is_ok': return B(good); case 'is_err': return B(!good);
      case 'unwrap': if (!good) this.panic(`called \`Result::unwrap()\` on an \`Err\` value: ${debug(x)}`, n); return x;
      case 'expect': if (!good) this.panic(`${deref(a[0]).v}: ${debug(x)}`, n); return x;
      case 'unwrap_err': if (good) this.panic(`called \`Result::unwrap_err()\` on an \`Ok\` value: ${debug(x)}`, n); return x;
      case 'expect_err': if (good) this.panic(`${deref(a[0]).v}: ${debug(x)}`, n); return x;
      case 'unwrap_or': return good ? x : a[0];
      case 'unwrap_or_else': return good ? x : call(a[0], x);
      case 'unwrap_or_default': return good ? x : I(0n, hint && BITS[hint.n] ? hint.n : '');
      case 'map': return good ? okV(call(a[0], x)) : r;
      case 'map_err': return good ? r : errV(call(a[0], x));
      case 'and_then': return good ? call(a[0], x) : r;
      case 'or_else': return good ? r : call(a[0], x);
      case 'ok': return good ? some(x) : none(); case 'err': return good ? none() : some(x);
      case 'map_or': return good ? call(a[1], x) : a[0];
      case 'as_ref': return r;
    }
    return undefined;
  }
  ordM(r: V, name: string, a: V[], n: N): V | undefined {
    const c = r.vn === 'Less' ? -1 : r.vn === 'Greater' ? 1 : 0;
    switch (name) {
      case 'reverse': return ordV(-c); case 'then': return c ? r : deref(a[0]); case 'then_with': return c ? r : this.callV(a[0], [], n);
      case 'is_lt': return B(c < 0); case 'is_gt': return B(c > 0); case 'is_eq': return B(c === 0); case 'is_le': return B(c <= 0); case 'is_ge': return B(c >= 0); case 'is_ne': return B(c !== 0);
    }
    return undefined;
  }
  iterM(r: V, name: string, a: V[], n: N, hint?: Ty, targs?: Ty[]): V | undefined {
    if (name === 'next' && r.k === 'iter') return r.pos < r.items.length ? some(r.items[r.pos++]) : none();
    const items = (): V[] => r.k === 'iter' ? r.items.slice(r.pos) : this.items(r);
    const call = (f: V, ...args: V[]) => this.callV(f, args, n);
    const truthy = (f: V, x: V) => !!deref(call(f, x)).v;
    const typeHint = (): Ty | undefined => targs?.[0] ?? hint;
    switch (name) {
      case 'iter': case 'into_iter': case 'iter_mut': case 'by_ref': return iter(items());
      case 'map': return iter(items().map(x => call(a[0], x)));
      case 'filter': return iter(items().filter(x => truthy(a[0], x)));
      case 'filter_map': return iter(items().map(x => call(a[0], x)).filter(o => o.vn === 'Some').map(o => o.vals[0]));
      case 'flat_map': return iter(items().flatMap(x => this.items(deref(call(a[0], x)))));
      case 'flatten': return iter(items().flatMap(x => this.items(deref(x))));
      case 'enumerate': return iter(items().map((x, i) => tup([usz(i), x])));
      case 'rev': return iter(items().reverse());
      case 'zip': return iter((() => { const o = this.items(deref(a[0])), me = items(); return me.slice(0, Math.min(me.length, o.length)).map((x, i) => tup([x, o[i]])); })());
      case 'take': return iter(items().slice(0, Number(deref(a[0]).v)));
      case 'skip': return iter(items().slice(Number(deref(a[0]).v)));
      case 'step_by': { const k = Number(deref(a[0]).v); return iter(items().filter((_, i) => i % k === 0)); }
      case 'chain': return iter([...items(), ...this.items(deref(a[0]))]);
      case 'take_while': { const o: V[] = []; for (const x of items()) { if (!truthy(a[0], x)) break; o.push(x); } return iter(o); }
      case 'skip_while': { const all = items(); let i = 0; while (i < all.length && truthy(a[0], all[i])) i++; return iter(all.slice(i)); }
      case 'cloned': case 'copied': return iter(items().map(x => cloneDeep(deref(x))));
      case 'peekable': return iter(items());
      case 'count': return usz(items().length);
      case 'last': { const i = items(); return i.length ? some(i[i.length - 1]) : none(); }
      case 'nth': { const i = items(), k = Number(deref(a[0]).v); return k < i.length ? some(i[k]) : none(); }
      case 'for_each': items().forEach(x => call(a[0], x)); return UNIT;
      case 'any': return B(items().some(x => truthy(a[0], x)));
      case 'all': return B(items().every(x => truthy(a[0], x)));
      case 'find': { const f = items().find(x => truthy(a[0], x)); return f ? some(f) : none(); }
      case 'position': { const i = items().findIndex(x => truthy(a[0], x)); return i < 0 ? none() : some(usz(i)); }
      case 'fold': return items().reduce((acc, x) => call(a[1], acc, x), a[0]);
      case 'sum': case 'product': {
        const t = typeHint(), it = items(); const prod = name === 'product';
        if (!it.length) return t?.n === 'f64' ? F(prod ? 1 : 0) : I(prod ? 1n : 0n, t && BITS[t.n] ? t.n : '');
        return it.map(x => deref(x)).reduce((acc, x) => this.arith(prod ? '*' : '+', acc, x, n));
      }
      case 'min': case 'max': {
        const it = items(); if (!it.length) return none();
        let best = it[0];
        for (const x of it.slice(1)) { const c = cmpV(x, best); if (name === 'max' ? c >= 0 : c < 0) best = x; }
        return some(best);
      }
      case 'min_by_key': case 'max_by_key': {
        const it = items(); if (!it.length) return none();
        let best = it[0], bk = call(a[0], best);
        for (const x of it.slice(1)) { const k = call(a[0], x), c = cmpV(k, bk); if (name === 'max_by_key' ? c >= 0 : c < 0) { best = x; bk = k; } }
        return some(best);
      }
      case 'min_by': case 'max_by': {
        const it = items(); if (!it.length) return none();
        let best = it[0];
        for (const x of it.slice(1)) { const o = deref(call(a[0], x, best)); const c = o.vn === 'Less' ? -1 : o.vn === 'Greater' ? 1 : 0; if (name === 'max_by' ? c >= 0 : c < 0) best = x; }
        return some(best);
      }
      case 'collect': return this.collect(items(), typeHint(), n);
      case 'unzip': { const it = items(); return tup([vec(it.map(t => t.v[0])), vec(it.map(t => t.v[1]))]); }
    }
    return undefined;
  }
  collect(it: V[], t: Ty | undefined, n: N): V {
    const name = t?.n === 'Result' || t?.n === 'Option' ? t.a[0]?.n : t?.n;
    if (t?.n === 'Result' || t?.n === 'Option') {
      const good = t.n === 'Result' ? 'Ok' : 'Some', out: V[] = [];
      for (const x of it) { const d = deref(x); if (d.vn !== good) return d; out.push(d.vals[0]); }
      const inner = this.collect(out, t.a[0], n); return t.n === 'Result' ? okV(inner) : some(inner);
    }
    if (name === 'String') return S(it.map(x => display(x)).join(''));
    if (name === 'HashMap') { const m = new Map<string, V[]>(); for (const x of it) m.set(keyStr(x.v[0]), [deref(x.v[0]), x.v[1]]); return { k: 'map', m }; }
    return vec(it.map(x => (x.k === 'ref' ? x.get() : x)));
  }
}
