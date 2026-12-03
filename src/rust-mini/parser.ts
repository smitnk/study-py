// Parser: tokens -> AST (loose tagged nodes) + item tables.
import { Tok, lex, syntaxErr, unsupportedErr } from './lexer';

export type N = { t: string; line: number; col: number; [k: string]: any };
export interface Ty { n: string; a: Ty[]; mut?: boolean; len?: N; line?: number }
export interface Param { pat: N; ty: Ty }
export interface FnDef { name: string; params: Param[]; self?: 'val' | 'mutval' | 'ref' | 'mut'; ret?: Ty; body: N; line: number; owner?: string }
export interface Field { name: string; ty: Ty }
export interface StructDef { name: string; kind: 'named' | 'tuple' | 'unit'; fields: Field[]; derives: Set<string>; line: number }
export interface VariantDef { name: string; kind: 'unit' | 'tuple' | 'named'; fields: Field[]; disc?: N }
export interface EnumDef { name: string; variants: VariantDef[]; derives: Set<string>; line: number }
export interface ConstDef { name: string; ty: Ty; e: N; line: number }
export interface Program {
  fns: Map<string, FnDef>; structs: Map<string, StructDef>; enums: Map<string, EnumDef>;
  impls: Map<string, Map<string, FnDef>>; consts: Map<string, ConstDef>; uses: Set<string>; src: string;
}

const BP: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 3, '>': 3, '<=': 3, '>=': 3, '|': 4, '^': 5, '&': 6, '<<': 7, '>>': 7, '+': 8, '-': 8, '*': 9, '/': 9, '%': 9 };
const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '^=', '&=', '|=', '<<=', '>>=']);
const BLOCKLIKE = new Set(['if', 'match', 'loop', 'while', 'for']);
const MACROS = new Set(['println', 'print', 'eprintln', 'eprint', 'format', 'vec', 'panic', 'assert', 'assert_eq', 'assert_ne', 'debug_assert', 'debug_assert_eq', 'debug_assert_ne', 'unreachable', 'todo', 'unimplemented', 'matches']);
const UNSUP_TYPES = new Set(['Box', 'Rc', 'Arc', 'RefCell', 'Cell', 'Mutex', 'RwLock', 'HashSet', 'BTreeMap', 'BTreeSet', 'VecDeque', 'BinaryHeap', 'Cow', 'PhantomData', 'Weak']);
const ALLOWED_USE = new Set(['std::collections::HashMap', 'std::collections', 'std::cmp::Ordering', 'std::cmp::max', 'std::cmp::min', 'std::cmp', 'std::mem', 'std::f64::consts', 'std::f64']);

class Parser {
  i = 0;
  toks: Tok[];
  prog: Program;
  constructor(public src: string) {
    this.toks = lex(src);
    this.prog = { fns: new Map(), structs: new Map(), enums: new Map(), impls: new Map(), consts: new Map(), uses: new Set(), src };
  }
  get tk() { return this.toks[this.i]; }
  peek(o = 1) { return this.toks[Math.min(this.i + o, this.toks.length - 1)]; }
  is(s: string, t: Tok = this.tk) { return (t.k === 'p' || t.k === 'id') && t.s === s; }
  eat(s: string) { if (this.is(s)) { this.i++; return true; } return false; }
  desc(t: Tok) { return t.k === 'eof' ? 'end of file' : t.s; }
  fail(msg: string, line = this.tk.line): never { throw syntaxErr(msg, line); }
  expect(s: string) { if (!this.eat(s)) this.fail(`expected \`${s}\`, found \`${this.desc(this.tk)}\``, s === ';' && this.i > 0 ? this.toks[this.i - 1].line : this.tk.line); }
  ident(): Tok { if (this.tk.k !== 'id') this.fail(`expected a name, found \`${this.desc(this.tk)}\``); return this.toks[this.i++]; }
  gt() {
    const t = this.tk;
    if (this.is('>')) this.i++;
    else if (this.is('>>')) this.toks[this.i] = { ...t, s: '>', col: t.col + 1 };
    else if (this.is('>=')) this.toks[this.i] = { ...t, s: '=', col: t.col + 1 };
    else if (this.is('>>=')) this.toks[this.i] = { ...t, s: '>=', col: t.col + 1 };
    else this.fail(`expected \`>\`, found \`${this.desc(t)}\``);
  }
  node(t: string, at: { line: number; col: number }, props: Record<string, any> = {}): N { return { t, line: at.line, col: at.col, ...props }; }

  // ---------- types ----------
  ty(): Ty {
    const t = this.tk;
    if (this.is('&') || this.is('&&')) {
      const dbl = this.is('&&'); this.i++;
      if (this.tk.k === 'life') throw unsupportedErr('lifetimes', t.line);
      const mut = this.eat('mut');
      const r: Ty = { n: '&', a: [this.ty()], mut, line: t.line };
      return dbl ? { n: '&', a: [r], line: t.line } : r;
    }
    if (this.eat('(')) {
      const a: Ty[] = []; let comma = false;
      while (!this.is(')')) { a.push(this.ty()); if (!this.eat(',')) break; comma = true; }
      this.expect(')');
      return a.length === 1 && !comma ? a[0] : { n: 'tuple', a, line: t.line };
    }
    if (this.eat('[')) {
      const el = this.ty();
      if (this.eat(';')) { const len = this.expr(); this.expect(']'); return { n: 'array', a: [el], len, line: t.line }; }
      this.expect(']'); return { n: 'slice', a: [el], line: t.line };
    }
    if (this.eat('!')) return { n: '!', a: [] };
    if (this.is('fn')) {
      this.i++; this.expect('('); const a: Ty[] = [];
      while (!this.is(')')) { a.push(this.ty()); if (!this.eat(',')) break; }
      this.expect(')');
      a.push(this.eat('->') ? this.ty() : { n: 'tuple', a: [] });
      return { n: 'fn', a, line: t.line };
    }
    if (this.is('dyn') || this.is('impl')) throw unsupportedErr(`\`${t.s}\` types (traits)`, t.line);
    if (this.tk.k === 'life') throw unsupportedErr('lifetimes', t.line);
    let name = this.ident().s;
    while (this.eat('::')) name = this.ident().s;
    if (UNSUP_TYPES.has(name)) throw unsupportedErr(name, t.line);
    const a: Ty[] = [];
    if (this.eat('<')) {
      while (!this.is('>') && !this.is('>>') && !this.is('>=')) {
        if ((this.tk as Tok).k === 'life') throw unsupportedErr('lifetimes', this.tk.line);
        a.push(this.ty()); if (!this.eat(',')) break;
      }
      this.gt();
    }
    return { n: name, a, line: t.line };
  }

  // ---------- items ----------
  attrs(): Set<string> {
    const d = new Set<string>();
    while (this.is('#')) {
      this.i++; this.eat('!'); this.expect('[');
      const isDerive = this.is('derive');
      let depth = 1;
      while (depth) {
        if (this.tk.k === 'eof') this.fail('unclosed attribute');
        if (this.is('[')) depth++; else if (this.is(']')) depth--;
        else if (isDerive && this.tk.k === 'id' && this.tk.s !== 'derive') d.add(this.tk.s);
        this.i++;
      }
    }
    return d;
  }
  isItemStart() {
    const t = this.tk;
    return t.k === 'id' && ['fn', 'struct', 'enum', 'impl', 'use', 'const', 'static', 'trait', 'mod', 'type', 'pub', 'unsafe', 'async', 'extern', 'macro_rules'].includes(t.s) && !(t.s === 'unsafe' && this.is('{', this.peek()))
      || this.is('#');
  }
  program(): Program {
    while (this.tk.k !== 'eof') this.item();
    return this.prog;
  }
  item() {
    const derives = this.attrs();
    while (this.is('pub')) { this.i++; if (this.is('(')) { while (!this.eat(')')) this.i++; } }
    const t = this.tk;
    if (t.k === 'eof') return;
    const unsup: Record<string, string> = { trait: 'traits', mod: 'modules (`mod`)', type: 'type aliases', unsafe: '`unsafe`', async: '`async`', extern: '`extern`', macro_rules: '`macro_rules!`', static: '`static`' };
    if (t.k === 'id' && unsup[t.s]) throw unsupportedErr(unsup[t.s], t.line);
    if (this.is('fn')) { const f = this.fn(); this.prog.fns.set(f.name, f); }
    else if (this.is('struct')) this.struct(derives);
    else if (this.is('enum')) this.enm(derives);
    else if (this.is('impl')) this.impl();
    else if (this.is('use')) this.use();
    else if (this.is('const')) {
      this.i++; const name = this.ident().s; this.expect(':'); const ty = this.ty(); this.expect('='); const e = this.expr(); this.expect(';');
      this.prog.consts.set(name, { name, ty, e, line: t.line });
    } else this.fail(`expected an item (fn, struct, enum, impl...), found \`${this.desc(t)}\``);
  }
  use() {
    this.expect('use'); const out: string[] = [];
    const tree = (pre: string) => {
      let p = pre;
      for (;;) {
        if (this.eat('{')) { while (!this.is('}')) { tree(p); if (!this.eat(',')) break; } this.expect('}'); return; }
        if (this.eat('*')) { out.push(p + '::*'); return; }
        p = p ? p + '::' + this.ident().s : this.ident().s;
        if (this.eat('::')) continue;
        if (this.eat('as')) this.ident();
        out.push(p); return;
      }
    };
    const line = this.tk.line; tree(''); this.expect(';');
    for (const p of out) {
      if (!ALLOWED_USE.has(p)) throw unsupportedErr(`use ${p}`, line);
      this.prog.uses.add(p.split('::').pop()!);
    }
  }
  fn(owner?: string): FnDef {
    const line = this.tk.line; this.expect('fn');
    const name = this.ident().s;
    if (this.is('<')) throw unsupportedErr(this.peek().k === 'life' ? 'lifetimes' : 'generics (`fn name<T>`)', line);
    this.expect('(');
    const params: Param[] = []; let self: FnDef['self'];
    while (!this.is(')')) {
      if (this.is('&') && (this.is('self', this.peek()) || (this.is('mut', this.peek()) && this.is('self', this.peek(2))))) {
        this.i++; self = this.eat('mut') ? 'mut' : 'ref'; this.i++;
      } else if (this.is('&') && this.peek().k === 'life') throw unsupportedErr('lifetimes', line);
      else if (this.is('self') || (this.is('mut') && this.is('self', this.peek()))) { self = this.eat('mut') ? 'mutval' : 'val'; this.i++; }
      else { const pat = this.pat1(); this.expect(':'); params.push({ pat, ty: this.ty() }); }
      if (!this.eat(',')) break;
    }
    this.expect(')');
    const ret = this.eat('->') ? this.ty() : undefined;
    if (this.is('where')) throw unsupportedErr('`where` clauses (generics)', line);
    const body = this.block();
    return { name, params, self, ret, body, line, owner };
  }
  struct(derives: Set<string>) {
    const line = this.tk.line; this.i++;
    const name = this.ident().s;
    if (this.is('<')) throw unsupportedErr(this.peek().k === 'life' ? 'lifetimes' : 'generic structs', line);
    const fields: Field[] = []; let kind: StructDef['kind'] = 'unit';
    if (this.eat('{')) {
      kind = 'named';
      while (!this.is('}')) { this.attrs(); this.eat('pub'); const n = this.ident().s; this.expect(':'); fields.push({ name: n, ty: this.ty() }); if (!this.eat(',')) break; }
      this.expect('}');
    } else if (this.eat('(')) {
      kind = 'tuple';
      while (!this.is(')')) { this.eat('pub'); fields.push({ name: String(fields.length), ty: this.ty() }); if (!this.eat(',')) break; }
      this.expect(')'); this.expect(';');
    } else this.expect(';');
    this.prog.structs.set(name, { name, kind, fields, derives, line });
  }
  enm(derives: Set<string>) {
    const line = this.tk.line; this.i++;
    const name = this.ident().s;
    if (this.is('<')) throw unsupportedErr(this.peek().k === 'life' ? 'lifetimes' : 'generic enums', line);
    this.expect('{');
    const variants: VariantDef[] = [];
    while (!this.is('}')) {
      this.attrs();
      const v: VariantDef = { name: this.ident().s, kind: 'unit', fields: [] };
      if (this.eat('(')) {
        v.kind = 'tuple';
        while (!this.is(')')) { v.fields.push({ name: String(v.fields.length), ty: this.ty() }); if (!this.eat(',')) break; }
        this.expect(')');
      } else if (this.eat('{')) {
        v.kind = 'named';
        while (!this.is('}')) { const n = this.ident().s; this.expect(':'); v.fields.push({ name: n, ty: this.ty() }); if (!this.eat(',')) break; }
        this.expect('}');
      }
      if (this.eat('=')) v.disc = this.expr();
      variants.push(v);
      if (!this.eat(',')) break;
    }
    this.expect('}');
    this.prog.enums.set(name, { name, variants, derives, line });
  }
  impl() {
    const line = this.tk.line; this.i++;
    if (this.is('<')) throw unsupportedErr('generics (`impl<T>`)', line);
    const name = this.ident().s;
    if (this.is('for') || this.is('::')) throw unsupportedErr('traits (`impl Trait for Type`)', line);
    if (this.is('<')) throw unsupportedErr('generics', line);
    this.expect('{');
    const m = this.prog.impls.get(name) ?? new Map<string, FnDef>();
    this.prog.impls.set(name, m);
    while (!this.is('}')) {
      this.attrs(); while (this.is('pub')) { this.i++; if (this.is('(')) while (!this.eat(')')) this.i++; }
      if (!this.is('fn')) throw unsupportedErr(`\`${this.desc(this.tk)}\` inside impl`, this.tk.line);
      const f = this.fn(name); m.set(f.name, f);
    }
    this.expect('}');
  }

  // ---------- statements ----------
  block(): N {
    const t = this.tk; this.expect('{');
    const stmts: N[] = []; let tail: N | undefined;
    while (!this.is('}')) {
      if (this.tk.k === 'eof') this.fail('this `{` is never closed', t.line);
      if (this.eat(';')) continue;
      const st = this.tk;
      if (this.is('let')) { stmts.push(this.letStmt()); continue; }
      if (this.isItemStart()) { this.item(); continue; }
      let e: N;
      const blockLike = st.k === 'life' || this.is('{') || (st.k === 'id' && BLOCKLIKE.has(st.s));
      if (blockLike) {
        e = this.primary(false);
        if (this.eat(';')) { stmts.push(this.node('expr', st, { e, semi: true })); continue; }
        if (this.is('}')) { tail = e; break; }
        stmts.push(this.node('expr', st, { e, semi: false })); continue;
      }
      e = this.expr();
      if (this.eat(';')) stmts.push(this.node('expr', st, { e, semi: true }));
      else if (this.is('}')) tail = e;
      else this.fail(`expected \`;\`, found \`${this.desc(this.tk)}\``, this.toks[this.i - 1].line);
    }
    this.expect('}');
    return this.node('block', t, { stmts, tail });
  }
  letStmt(): N {
    const t = this.tk; this.i++;
    const pat = this.pat();
    const ty = this.eat(':') ? this.ty() : undefined;
    let init: N | undefined, els: N | undefined;
    if (this.eat('=')) { init = this.expr(); if (this.eat('else')) els = this.block(); }
    this.expect(';');
    return this.node('let', t, { pat, ty, init, els });
  }

  // ---------- expressions ----------
  expr(ns = false): N {
    const l = this.range(ns);
    if (this.tk.k === 'p' && ASSIGN.has(this.tk.s)) {
      const op = this.tk.s; this.i++;
      return this.node('assign', l, { op, l, r: this.expr(ns) });
    }
    return l;
  }
  canStart(ns: boolean) {
    const t = this.tk;
    if (t.k === 'eof') return false;
    if (t.k === 'p' && [')', ']', '}', ',', ';', '=>', '='].includes(t.s)) return false;
    if (ns && this.is('{')) return false;
    return true;
  }
  range(ns: boolean): N {
    const t = this.tk;
    if (this.is('..') || this.is('..=')) {
      const incl = this.is('..='); this.i++;
      return this.node('range', t, { hi: this.canStart(ns) ? this.bin(0, ns) : undefined, incl });
    }
    const lo = this.bin(0, ns);
    if (this.is('..') || this.is('..=')) {
      const incl = this.is('..='); this.i++;
      return this.node('range', lo, { lo, hi: this.canStart(ns) ? this.bin(0, ns) : undefined, incl });
    }
    return lo;
  }
  bin(min: number, ns: boolean): N {
    let l = this.unary(ns);
    for (;;) {
      const t = this.tk;
      if (this.is('as') && t.k === 'id') {
        if (10 < min) break;
        this.i++; l = this.node('as', l, { e: l, ty: this.ty() }); continue;
      }
      const bp = t.k === 'p' ? BP[t.s] : undefined;
      if (bp === undefined || bp < min) break;
      this.i++;
      const r = this.bin(bp + 1, ns);
      l = this.node('bin', l, { op: t.s, l, r });
    }
    return l;
  }
  unary(ns: boolean): N {
    const t = this.tk;
    if (this.is('-')) {
      this.i++; const e = this.unary(ns);
      if (e.t === 'int' && !e.neg) return { ...e, v: -e.v, neg: true, line: t.line, col: t.col };
      if (e.t === 'float' && !e.neg) return { ...e, v: -e.v, neg: true, line: t.line, col: t.col };
      return this.node('un', t, { op: '-', e });
    }
    if (this.is('!') || this.is('*')) { this.i++; return this.node('un', t, { op: t.s, e: this.unary(ns) }); }
    if (this.is('&') || this.is('&&')) {
      const dbl = this.is('&&'); this.i++;
      if (this.tk.k === 'life') throw unsupportedErr('lifetimes', t.line);
      const mut = this.eat('mut');
      let r = this.node('ref', t, { mut, e: this.unary(ns) });
      if (dbl) r = this.node('ref', t, { mut: false, e: r });
      return r;
    }
    return this.postfix(ns);
  }
  args(close: string): N[] {
    const a: N[] = [];
    while (!this.is(close)) { a.push(this.expr()); if (!this.eat(',')) break; }
    this.expect(close); return a;
  }
  turbofish(): Ty[] | undefined {
    if (!(this.is('::') && this.is('<', this.peek()))) return undefined;
    this.i += 2; const a: Ty[] = [];
    while (!this.is('>') && !this.is('>>')) { a.push(this.ty()); if (!this.eat(',')) break; }
    this.gt(); return a;
  }
  postfix(ns: boolean): N {
    let e = this.primary(ns);
    for (;;) {
      const t = this.tk;
      if (this.is('(')) { this.i++; e = this.node('call', e, { f: e, args: this.args(')') }); }
      else if (this.is('[')) { this.i++; const i = this.expr(); this.expect(']'); e = this.node('index', e, { e, i }); }
      else if (this.is('?')) { this.i++; e = this.node('try', e, { e }); }
      else if (this.is('.')) {
        this.i++; const m = this.tk;
        if (m.k === 'int') { this.i++; e = this.node('field', e, { e, name: m.s }); continue; }
        if (m.k === 'float') this.fail('tuple index like `t.0.1` is not supported here; use parentheses');
        const name = this.ident().s;
        if (name === 'await') throw unsupportedErr('`async`/`await`', m.line);
        const targs = this.turbofish();
        if (this.is('(')) { this.i++; e = this.node('mcall', m, { recv: e, name, targs, args: this.args(')') }); }
        else e = this.node('field', m, { e, name });
      } else break;
      void t;
    }
    return e;
  }
  cond(): N { return this.expr(true); }
  primary(ns: boolean): N {
    const t = this.tk;
    switch (t.k) {
      case 'int': this.i++; return this.node('int', t, { v: BigInt(t.s), suf: t.suf });
      case 'float': this.i++; return this.node('float', t, { v: Number(t.s) });
      case 'str': this.i++; return this.node('str', t, { v: t.s });
      case 'char': this.i++; return this.node('char', t, { v: t.s });
      case 'life': { // loop label
        this.i++; this.expect(':');
        const l = this.primary(ns);
        if (!['loop', 'while', 'for'].includes(l.t)) this.fail('a label must be on a loop', t.line);
        l.label = t.s; return l;
      }
      case 'eof': this.fail('unexpected end of file, expected an expression');
    }
    if (this.is('(')) {
      this.i++;
      if (this.eat(')')) return this.node('tuple', t, { es: [] });
      const first = this.expr();
      if (this.eat(')')) return first;
      const es = [first];
      while (this.eat(',')) { if (this.is(')')) break; es.push(this.expr()); }
      this.expect(')'); return this.node('tuple', t, { es });
    }
    if (this.is('[')) {
      this.i++;
      if (this.eat(']')) return this.node('array', t, { es: [] });
      const first = this.expr();
      if (this.eat(';')) { const n = this.expr(); this.expect(']'); return this.node('repeat', t, { e: first, n, vec: false }); }
      const es = [first];
      while (this.eat(',')) { if (this.is(']')) break; es.push(this.expr()); }
      this.expect(']'); return this.node('array', t, { es });
    }
    if (this.is('{')) return this.block();
    if (this.is('|') || this.is('||') || this.is('move')) {
      const mv = this.eat('move'); const params: Param[] = [];
      if (!this.eat('||')) {
        this.expect('|');
        while (!this.is('|')) { const pat = this.pat1(); const ty = this.eat(':') ? this.ty() : (undefined as any); params.push({ pat, ty }); if (!this.eat(',')) break; }
        this.expect('|');
      }
      let ret: Ty | undefined;
      if (this.eat('->')) ret = this.ty();
      return this.node('closure', t, { params, ret, move: mv, body: ret ? this.block() : this.expr(ns) });
    }
    if (t.k !== 'id') this.fail(`expected an expression, found \`${t.s}\``);
    switch (t.s) {
      case 'true': case 'false': this.i++; return this.node('bool', t, { v: t.s === 'true' });
      case 'if': return this.ifExpr();
      case 'let': { this.i++; const pat = this.pat(); this.expect('='); return this.node('letc', t, { pat, e: this.bin(3, true) }); }
      case 'match': {
        this.i++; const e = this.expr(true); this.expect('{'); const arms: N[] = [];
        while (!this.is('}')) {
          this.attrs(); const at = this.tk;
          const pat = this.pat();
          const guard = this.eat('if') ? this.expr() : undefined;
          this.expect('=>');
          let body: N;
          if (this.is('{')) { body = this.block(); this.eat(','); }
          else { body = this.expr(); if (!this.eat(',') && !this.is('}')) this.fail(`expected \`,\` after the match arm, found \`${this.desc(this.tk)}\``); }
          arms.push(this.node('arm', at, { pat, guard, body }));
        }
        this.expect('}'); return this.node('match', t, { e, arms });
      }
      case 'loop': this.i++; return this.node('loop', t, { body: this.block() });
      case 'while': { this.i++; const c = this.cond(); return this.node('while', t, { c, body: this.block() }); }
      case 'for': { this.i++; const pat = this.pat(); this.expect('in'); const it = this.expr(true); return this.node('for', t, { pat, it, body: this.block() }); }
      case 'break': {
        this.i++; const label = this.tk.k === 'life' ? this.toks[this.i++].s : undefined;
        return this.node('break', t, { label, e: this.canStart(ns) ? this.expr(ns) : undefined });
      }
      case 'continue': { this.i++; const label = this.tk.k === 'life' ? this.toks[this.i++].s : undefined; return this.node('continue', t, { label }); }
      case 'return': this.i++; return this.node('return', t, { e: this.canStart(ns) ? this.expr(ns) : undefined });
      case 'unsafe': throw unsupportedErr('`unsafe`', t.line);
      case 'async': case 'await': throw unsupportedErr('`async`/`await`', t.line);
      case 'dyn': case 'impl': throw unsupportedErr('traits', t.line);
    }
    // path, macro, struct literal
    const segs = [this.ident().s]; let targs: Ty[] | undefined;
    for (;;) {
      if (this.is('::') && this.is('<', this.peek())) { targs = this.turbofish(); continue; }
      if (this.eat('::')) { segs.push(this.ident().s); continue; }
      break;
    }
    if (this.is('!') && segs.length === 1 && !this.is('=', this.peek())) { this.i++; return this.macro(segs[0], t); }
    if (!ns && this.is('{') && /^[A-Z]/.test(segs[segs.length - 1]) && this.structLitAhead()) {
      this.i++; const fields: { name: string; e: N }[] = []; let base: N | undefined;
      while (!this.is('}')) {
        if (this.eat('..')) { base = this.expr(); break; }
        const ft = this.tk; const name = this.ident().s;
        fields.push({ name, e: this.eat(':') ? this.expr() : this.node('path', ft, { segs: [name] }) });
        if (!this.eat(',')) break;
      }
      this.expect('}'); return this.node('slit', t, { segs, fields, base });
    }
    return this.node('path', t, { segs, targs });
  }
  structLitAhead() { // `Name {` followed by `}` , `ident :`, `ident ,`, `ident }` or `..`
    const a = this.peek(), b = this.peek(2);
    return this.is('}', a) || this.is('..', a) || (a.k === 'id' && (this.is(':', b) || this.is(',', b) || this.is('}', b)));
  }
  ifExpr(): N {
    const t = this.tk; this.i++;
    const c = this.cond(); const then = this.block();
    let els: N | undefined;
    if (this.eat('else')) els = this.is('if') ? this.ifExpr() : this.block();
    return this.node('if', t, { c, then, els });
  }
  macro(name: string, t: Tok): N {
    if (!MACROS.has(name)) throw unsupportedErr(`${name}!`, t.line);
    const open = this.tk.s; if (!['(', '[', '{'].includes(open)) this.fail('expected `(` after the macro name');
    this.i++; const close = open === '(' ? ')' : open === '[' ? ']' : '}';
    const args: N[] = []; let rep: N | undefined, text = '', pat: N | undefined, guard: N | undefined;
    while (!this.is(close)) {
      if (name === 'matches' && args.length === 1) {
        pat = this.pat(); if (this.eat('if')) guard = this.expr(); this.eat(','); break;
      }
      const st = this.tk;
      if (st.k === 'id' && this.is('=', this.peek()) && name !== 'vec') {
        this.i += 2; args.push(this.node('named', st, { name: st.s, e: this.expr() }));
      } else {
        args.push(this.expr());
        if (args.length === 1) text = this.src.slice(st.pos, this.toks[this.i - 1].end);
        if (name === 'vec' && args.length === 1 && this.eat(';')) { rep = this.expr(); break; }
      }
      if (!this.eat(',')) break;
    }
    this.expect(close);
    if (rep) return this.node('repeat', t, { e: args[0], n: rep, vec: true });
    return this.node('mac', t, { name, args, text, pat, guard });
  }

  // ---------- patterns ----------
  pat(): N {
    this.eat('|');
    const first = this.pat1();
    if (!this.is('|')) return first;
    const ps = [first];
    while (this.eat('|')) ps.push(this.pat1());
    return this.node('por', first, { ps });
  }
  patLit(): N | undefined {
    const t = this.tk;
    if (this.is('-') && (this.peek().k === 'int' || this.peek().k === 'float')) { this.i++; const e = this.primary(true); return { ...e, v: -e.v, line: t.line, col: t.col }; }
    if (t.k === 'int' || t.k === 'float' || t.k === 'str' || t.k === 'char' || this.is('true') || this.is('false')) return this.primary(true);
    return undefined;
  }
  pat1(): N {
    const t = this.tk;
    if (this.is('..')) { this.i++; return this.node('prest', t); }
    if (this.is('&') || this.is('&&')) { this.i++; this.eat('mut'); return this.node('pref', t, { p: this.pat1() }); }
    if (this.is('(')) {
      this.i++; const ps: N[] = []; let comma = false;
      while (!this.is(')')) { ps.push(this.is('..') ? (this.i++, this.node('prest', t)) : this.pat()); if (!this.eat(',')) break; comma = true; }
      this.expect(')');
      return ps.length === 1 && !comma && ps[0].t !== 'prest' ? ps[0] : this.node('ptuple', t, { ps });
    }
    if (this.is('[')) {
      this.i++; const ps: N[] = [];
      while (!this.is(']')) {
        if (this.is('..')) { this.i++; ps.push(this.node('prest', t)); }
        else {
          const p = this.pat();
          if (this.is('@') ) { /* handled in pbind */ }
          ps.push(p);
        }
        if (!this.eat(',')) break;
      }
      this.expect(']'); return this.node('pslice', t, { ps });
    }
    const lit = this.patLit();
    if (lit) {
      if (this.is('..=') || this.is('...') || this.is('..')) {
        const incl = !this.is('..'); this.i++;
        const hi = this.patLit();
        return this.node('prange', t, { lo: lit, hi, incl });
      }
      return this.node('plit', t, { e: lit });
    }
    if (this.is('ref') || this.is('mut')) {
      let mut = false; while (this.is('ref') || this.is('mut')) { if (this.is('mut')) mut = true; this.i++; }
      return this.node('pbind', t, { name: this.ident().s, mut });
    }
    if (t.k !== 'id') this.fail(`expected a pattern, found \`${this.desc(t)}\``);
    if (t.s === '_') { this.i++; return this.node('pwild', t); }
    const segs = [this.ident().s];
    while (this.eat('::')) segs.push(this.ident().s);
    if (this.eat('(')) {
      const ps: N[] = [];
      while (!this.is(')')) { ps.push(this.is('..') ? (this.i++, this.node('prest', t)) : this.pat()); if (!this.eat(',')) break; }
      this.expect(')'); return this.node('ptstruct', t, { segs, ps });
    }
    if (this.is('{') ) {
      this.i++; const fields: { name: string; p: N }[] = []; let rest = false;
      while (!this.is('}')) {
        if (this.eat('..')) { rest = true; break; }
        const ft = this.tk; let m = false; if (this.is('ref') || this.is('mut')) { m = this.is('mut'); this.i++; }
        const name = this.ident().s;
        fields.push({ name, p: this.eat(':') ? this.pat() : this.node('pbind', ft, { name, mut: m }) });
        if (!this.eat(',')) break;
      }
      this.expect('}'); return this.node('pstruct', t, { segs, fields, rest });
    }
    if (segs.length === 1 && !(this.is('..=') || this.is('..'))) {
      const sub = this.eat('@') ? this.pat1() : undefined;
      return this.node('pbind', t, { name: segs[0], mut: false, sub });
    }
    if (this.is('..=') || this.is('..')) { // CONST..=CONST
      const incl = this.is('..='); this.i++;
      const hiTok = this.tk; const hiName = this.ident().s;
      return this.node('prange', t, { lo: this.node('path', t, { segs }), hi: this.node('path', hiTok, { segs: [hiName] }), incl });
    }
    return this.node('ppath', t, { segs });
  }
}

export function parse(src: string): Program { return new Parser(src).program(); }
