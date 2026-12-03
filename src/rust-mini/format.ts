// println!-style format strings, Display / Debug rendering of runtime values.
export interface V { k: string; [x: string]: any }

export const BITS: Record<string, [number, boolean]> = {
  i8: [8, true], i16: [16, true], i32: [32, true], i64: [64, true], i128: [128, true], isize: [64, true],
  u8: [8, false], u16: [16, false], u32: [32, false], u64: [64, false], u128: [128, false], usize: [64, false],
};

export class FmtErr extends Error {
  constructor(public code: string, public msg: string, public simple: string) { super(msg); }
}
export const deref = (v: V): V => (v.k === 'ref' ? deref(v.get()) : v);

// ---------- parsing ----------
export interface Spec { fill: string; align: '' | '<' | '>' | '^'; sign: boolean; alt: boolean; zero: boolean; width?: number | { a: number | string }; prec?: number | { a: number | string }; ty: string }
export type Piece = string | { arg: number | string; spec: Spec };

const SPEC = /^(?:(.)?([<^>]))?(\+)?(#)?(0)?(\d+\$?|[A-Za-z_]\w*\$)?(?:\.(\d+\$?|[A-Za-z_]\w*\$|\*))?(\?|x\?|X\?|x|X|b|o|e|E)?$/u;
const dim = (s?: string): number | { a: number | string } | undefined =>
  s === undefined ? undefined : s.endsWith('$') ? { a: /^\d/.test(s) ? +s.slice(0, -1) : s.slice(0, -1) } : +s;

export function parseFmt(s: string): Piece[] {
  const out: Piece[] = []; let lit = '', next = 0, i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '{') {
      if (s[i + 1] === '{') { lit += '{'; i += 2; continue; }
      const e = s.indexOf('}', i);
      if (e < 0) throw new Error('invalid format string: expected `}` but string was terminated');
      const inner = s.slice(i + 1, e); i = e + 1;
      if (lit) { out.push(lit); lit = ''; }
      const ci = inner.indexOf(':');
      const argTxt = (ci < 0 ? inner : inner.slice(0, ci)).trim(), specTxt = ci < 0 ? '' : inner.slice(ci + 1);
      const m = SPEC.exec(specTxt);
      if (!m) throw new Error(`invalid format string: unknown format \`${specTxt}\``);
      const spec: Spec = { fill: m[1] ?? ' ', align: (m[2] as Spec['align']) ?? '', sign: !!m[3], alt: !!m[4], zero: !!m[5], width: dim(m[6]), ty: m[8] === 'x?' || m[8] === 'X?' ? '?' : m[8] ?? '' };
      if (m[7] === '*') spec.prec = { a: next++ }; else spec.prec = dim(m[7]) as Spec['prec'];
      const arg: number | string = argTxt === '' ? next++ : /^\d+$/.test(argTxt) ? +argTxt : argTxt;
      out.push({ arg, spec });
    } else if (c === '}') {
      if (s[i + 1] === '}') { lit += '}'; i += 2; continue; }
      throw new Error('invalid format string: unmatched `}` found');
    } else { lit += c; i++; }
  }
  if (lit) out.push(lit);
  return out;
}

// ---------- floats ----------
function expand(s: string): string {
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(s)!;
  const d = m[2] + (m[3] || ''), e = +m[4];
  if (e >= 0) return m[1] + (d.length <= e + 1 ? d + '0'.repeat(e + 1 - d.length) : d.slice(0, e + 1) + '.' + d.slice(e + 1));
  return m[1] + '0.' + '0'.repeat(-e - 1) + d;
}
function decomp(x: number): [bigint, number] {
  const dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, Math.abs(x));
  const hi = dv.getUint32(0), lo = dv.getUint32(4), exp = (hi >>> 20) & 0x7ff;
  const m = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
  return exp === 0 ? [m, -1074] : [m | (1n << 52n), exp - 1075];
}
function toFixedRust(x: number, p: number): string {
  const neg = x < 0 || Object.is(x, -0), ax = Math.abs(x);
  let digits: string;
  if (ax >= 1e21) digits = (BigInt(ax) * 10n ** BigInt(p)).toString();
  else {
    const [M, E] = decomp(ax); // ax = M * 2^E ; round(ax * 10^p) with ties to even, exactly
    let n: bigint;
    if (E >= 0) n = (M << BigInt(E)) * 10n ** BigInt(p);
    else {
      const num = M * 10n ** BigInt(p), den = 1n << BigInt(-E);
      n = num / den; const r = num % den;
      if (r * 2n > den || (r * 2n === den && n % 2n === 1n)) n += 1n;
    }
    digits = n.toString();
  }
  if (p > 0) { digits = digits.padStart(p + 1, '0'); digits = digits.slice(0, -p) + '.' + digits.slice(-p); }
  return (neg ? '-' : '') + digits;
}
export function fmtFloat(x: number, prec?: number, debug = false): string {
  if (Number.isNaN(x)) return 'NaN';
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
  if (prec !== undefined) return toFixedRust(x, prec);
  const ax = Math.abs(x);
  if (debug && ax !== 0 && (ax >= 1e16 || ax < 1e-4)) return x.toExponential().replace('e+', 'e');
  let s = String(x);
  if (Object.is(x, -0)) s = '-0';
  if (s.includes('e')) s = expand(s);
  return debug && !s.includes('.') ? s + '.0' : s;
}

// ---------- Display / Debug ----------
export function typeName(v: V): string {
  v = deref(v);
  switch (v.k) {
    case 'int': return v.ty || 'i32';
    case 'float': return 'f64';
    case 'bool': return 'bool'; case 'char': return 'char'; case 'str': return '&str'; case 'unit': return '()';
    case 'tuple': return `(${v.v.map(typeName).join(', ')})`;
    case 'vec': return v.arr ? `[${v.v.length ? typeName(v.v[0]) : '_'}; ${v.v.length}]` : `Vec<${v.v.length ? typeName(v.v[0]) : '_'}>`;
    case 'struct': return v.name;
    case 'enum': return v.en === 'Option' ? `Option<${v.vals.length ? typeName(v.vals[0]) : '_'}>` : v.en === 'Result' ? 'Result<_, _>' : v.en;
    case 'map': return 'HashMap<_, _>';
    default: return v.k;
  }
}
const noDisplay = (v: V) => new FmtErr('E0277', `\`${typeName(v)}\` doesn't implement \`std::fmt::Display\``,
  `\`{}\` can only print simple things like numbers and text. \`${typeName(v)}\` has no single way to print, like a bus with many wires. Use \`{:?}\` to see it (a struct needs \`#[derive(Debug)]\` above it).`);

export function display(v: V, prec?: number): string {
  v = deref(v);
  switch (v.k) {
    case 'int': return v.v.toString();
    case 'float': return fmtFloat(v.v, prec);
    case 'bool': return String(v.v);
    case 'char': return v.v;
    case 'str': return prec !== undefined ? [...v.v].slice(0, prec).join('') : v.v;
    case 'iter': if (v.disp !== undefined) return v.disp; break;
    case 'err': return v.disp;
  }
  throw noDisplay(v);
}
const escStr = (s: string, q: string) => {
  let o = '';
  for (const c of s) {
    if (c === q || c === '\\') o += '\\' + c;
    else if (c === '\n') o += '\\n'; else if (c === '\r') o += '\\r'; else if (c === '\t') o += '\\t'; else if (c === '\0') o += '\\0';
    else if (c < ' ' || c === '\x7f') o += `\\u{${c.charCodeAt(0).toString(16)}}`;
    else o += c;
  }
  return o;
};
function comp(prefix: string, open: string, close: string, items: string[], pretty: boolean, ind: string, pad = false): string {
  if (!items.length) return prefix + (open === '{' && pad ? '' : open + close);
  if (pretty) return `${prefix}${open}\n${items.map(i => `${ind}    ${i},\n`).join('')}${ind}${close}`;
  return pad ? `${prefix}${open} ${items.join(', ')} ${close}` : `${prefix}${open}${items.join(', ')}${close}`;
}
export function debug(v: V, pretty = false, ind = '', prec?: number): string {
  v = deref(v);
  const d = (x: V) => debug(x, pretty, pretty ? ind + '    ' : ind, prec);
  switch (v.k) {
    case 'int': case 'bool': return String(v.v);
    case 'float': return fmtFloat(v.v, prec, true);
    case 'char': return `'${escStr(v.v, '\'')}'`;
    case 'str': return `"${escStr(v.v, '"')}"`;
    case 'unit': return '()';
    case 'tuple': return v.v.length === 1 && !pretty ? `(${d(v.v[0])},)` : comp('', '(', ')', v.v.map(d), pretty, ind);
    case 'vec': return comp('', '[', ']', v.v.map(d), pretty, ind);
    case 'map': return comp('', '{', '}', [...v.m.values()].map(([k, x]: V[]) => `${d(k)}: ${d(x)}`), pretty, ind);
    case 'struct': {
      if (!v.def.derives.has('Debug')) throw noDebug(v.name);
      const f = v.def.fields as { name: string }[];
      if (v.def.kind === 'unit') return v.name;
      return v.def.kind === 'tuple' ? comp(v.name, '(', ')', f.map(x => d(v.f[x.name])), pretty, ind)
        : comp(v.name + ' ', '{', '}', f.map(x => `${x.name}: ${d(v.f[x.name])}`), pretty, ind, true);
    }
    case 'enum': {
      if (v.def && !v.def.derives.has('Debug')) throw noDebug(v.en);
      if (!v.vals.length) return v.vn;
      return v.names ? comp(v.vn + ' ', '{', '}', v.names.map((n: string, i: number) => `${n}: ${d(v.vals[i])}`), pretty, ind, true)
        : comp(v.vn, '(', ')', v.vals.map(d), pretty, ind);
    }
    case 'iter': return `[${v.items.map((x: V) => debug(x)).join(', ')}]`;
    case 'err': return v.dbg; // builtin error values (ParseIntError ...)
  }
  throw new FmtErr('E0277', `\`${v.k}\` doesn't implement \`Debug\``, 'This value cannot be printed with `{:?}`.');
}
const noDebug = (n: string) => new FmtErr('E0277', `\`${n}\` doesn't implement \`Debug\``,
  `To print \`${n}\` with \`{:?}\`, add \`#[derive(Debug)]\` on the line above \`${n}\`. It is like telling the meter how to read this part.`);

// ---------- render one placeholder ----------
export interface Resolved { fill: string; align: string; sign: boolean; alt: boolean; zero: boolean; width?: number; prec?: number; ty: string }
export function formatOne(v: V, sp: Resolved): string {
  v = deref(v);
  let body: string, numeric = v.k === 'int' || v.k === 'float', prefix = '';
  if (sp.ty === '' ) body = display(v, sp.prec);
  else if (sp.ty === '?') body = debug(v, sp.alt, '', sp.prec);
  else if ('xXbo'.includes(sp.ty)) {
    if (v.k !== 'int') throw new FmtErr('E0277', `the trait bound \`${typeName(v)}: ${sp.ty === 'b' ? 'Binary' : 'LowerHex'}\` is not satisfied`, `\`{:${sp.ty}}\` only works on whole numbers.`);
    let n: bigint = v.v; if (n < 0n) n += 1n << BigInt(BITS[v.ty || 'i32'][0]);
    body = n.toString({ x: 16, X: 16, b: 2, o: 8 }[sp.ty as 'x']); if (sp.ty === 'X') body = body.toUpperCase();
    if (sp.alt) prefix = { x: '0x', X: '0x', b: '0b', o: '0o' }[sp.ty as 'x'];
  } else throw new FmtErr('unsupported', 'format {:e}', "Mini Rust does not know `{:e}` yet. Tap 'Run real Rust' (needs internet).");
  let sign = '';
  if (numeric && body[0] === '-') { sign = '-'; body = body.slice(1); } else if (numeric && sp.sign) sign = '+';
  const len = [...sign, ...prefix, ...body].length;
  if (sp.width === undefined || len >= sp.width) return sign + prefix + body;
  const padN = sp.width - len;
  if (sp.zero && numeric) return sign + prefix + '0'.repeat(padN) + body;
  const al = sp.align || (numeric ? '>' : '<');
  const l = al === '>' ? padN : al === '^' ? Math.floor(padN / 2) : 0;
  return sp.fill.repeat(l) + sign + prefix + body + sp.fill.repeat(padN - l);
}

export function render(pieces: Piece[], pos: V[], named: (n: string) => V): string {
  let out = '';
  const dimOf = (x: number | { a: number | string } | undefined): number | undefined => {
    if (x === undefined || typeof x === 'number') return x;
    const v = deref(typeof x.a === 'number' ? pos[x.a] : named(x.a));
    return Number(v.v);
  };
  for (const p of pieces) {
    if (typeof p === 'string') { out += p; continue; }
    const v = typeof p.arg === 'number' ? pos[p.arg] : named(p.arg);
    out += formatOne(v, { ...p.spec, width: dimOf(p.spec.width), prec: dimOf(p.spec.prec) });
  }
  return out;
}
