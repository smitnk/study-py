// Tokenizer for the mini Rust subset.
export interface Tok { k: 'id' | 'int' | 'float' | 'str' | 'char' | 'life' | 'p' | 'eof'; s: string; line: number; col: number; pos: number; end: number; suf?: string }

export class RustErr extends Error {
  constructor(public code: string, public line: number, public msg: string, public simple: string, public unsup = false, public col = 0) { super(msg); }
}
export const unsupportedErr = (what: string, line: number) =>
  new RustErr('unsupported', line, `Mini Rust does not support ${what}`, `Mini Rust does not know \`${what}\` yet. Tap 'Run real Rust' (needs internet).`, true);
export const syntaxErr = (msg: string, line: number) =>
  new RustErr('syntax', line, `syntax error: ${msg}`, `Mini Rust could not read line ${line}. Check the brackets ( ) { }, the quotes and the \`;\` near it. (${msg})`);

const PUNCT = ['<<=', '>>=', '..=', '...', '::', '->', '=>', '==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '^=', '&=', '|=', '<<', '>>', '..'];
const SUFFIX = /^_?(i8|i16|i32|i64|i128|isize|u8|u16|u32|u64|u128|usize|f32|f64)/;

export function lex(src: string): Tok[] {
  const t: Tok[] = [];
  let i = 0, line = 1, ls = 0;
  const n = src.length;
  const escape = (): string => { // src[i] is the char after the backslash
    const c = src[i++];
    switch (c) {
      case 'n': return '\n'; case 'r': return '\r'; case 't': return '\t'; case '0': return '\0';
      case '\\': case '\'': case '"': return c;
      case 'x': { const h = src.slice(i, i + 2); i += 2; return String.fromCharCode(parseInt(h, 16)); }
      case 'u': { const e = src.indexOf('}', i); const h = src.slice(i + 1, e).replace(/_/g, ''); i = e + 1; return String.fromCodePoint(parseInt(h, 16)); }
    }
    throw syntaxErr(`unknown escape \\${c}`, line);
  };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; ls = i; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') {
      let d = 1; i += 2;
      while (i < n && d) {
        if (src[i] === '/' && src[i + 1] === '*') { d++; i += 2; }
        else if (src[i] === '*' && src[i + 1] === '/') { d--; i += 2; }
        else { if (src[i] === '\n') { line++; ls = i + 1; } i++; }
      }
      continue;
    }
    const start = i, tl = line, tc = i - ls + 1;
    const add = (k: Tok['k'], s: string, suf?: string) => t.push({ k, s, line: tl, col: tc, pos: start, end: i, suf });
    // raw strings r"..." r#"..."#
    const raw = /^r(#*)"/.exec(src.slice(i, i + 12));
    if (raw) {
      const close = '"' + raw[1];
      const e = src.indexOf(close, i + raw[0].length);
      if (e < 0) throw syntaxErr('unterminated raw string', tl);
      const body = src.slice(i + raw[0].length, e);
      for (const ch of body) if (ch === '\n') line++;
      i = e + close.length; add('str', body); continue;
    }
    if (c === 'b' && src[i + 1] === '"') throw unsupportedErr('byte strings', tl);
    if (c === 'b' && src[i + 1] === '\'') { // byte char -> u8 number
      i += 2; const ch = src[i] === '\\' ? (i++, escape()) : src[i++];
      i++; add('int', String(ch.charCodeAt(0)), 'u8'); continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      while (i < n && /[A-Za-z0-9_]/.test(src[i])) i++;
      add('id', src.slice(start, i)); continue;
    }
    if (/[0-9]/.test(c)) {
      const prevDot = t.length > 0 && t[t.length - 1].k === 'p' && t[t.length - 1].s === '.';
      let s = '', isF = false, suf: string | undefined;
      if (c === '0' && /[xob]/.test(src[i + 1] || '')) {
        const hex = src[i + 1] === 'x';
        i += 2; const b = i;
        while (i < n && (hex ? /[0-9a-fA-F_]/ : /[0-9_]/).test(src[i])) i++;
        let body = src.slice(b, i);
        const m = /_?([iu](8|16|32|64|128|size))$/.exec(body);
        if (m && hex) { suf = m[1]; body = body.slice(0, m.index); }
        else { const sm = SUFFIX.exec(src.slice(i)); if (sm) { suf = sm[1]; i += sm[0].length; } }
        s = src.slice(start, start + 2) + body.replace(/_/g, '');
      } else {
        while (i < n && /[0-9_]/.test(src[i])) i++;
        if (!prevDot && src[i] === '.' && src[i + 1] !== '.' && !/[A-Za-z_]/.test(src[i + 1] || '')) {
          isF = true; i++;
          while (i < n && /[0-9_]/.test(src[i])) i++;
        }
        if (!prevDot && /[eE]/.test(src[i] || '') && /^[eE][+-]?[0-9]/.test(src.slice(i, i + 3))) {
          isF = true; i += 2; while (i < n && /[0-9_]/.test(src[i])) i++;
        }
        s = src.slice(start, i).replace(/_/g, '');
        const sm = SUFFIX.exec(src.slice(i));
        if (sm) { suf = sm[1]; i += sm[0].length; if (suf[0] === 'f') isF = true; }
      }
      add(isF ? 'float' : 'int', s, suf); continue;
    }
    if (c === '"') {
      i++; let s = '';
      while (i < n && src[i] !== '"') {
        if (src[i] === '\\') {
          i++;
          if (src[i] === '\n') { while (i < n && /\s/.test(src[i])) { if (src[i] === '\n') { line++; ls = i + 1; } i++; } continue; }
          s += escape();
        } else { if (src[i] === '\n') { line++; ls = i + 1; } s += src[i++]; }
      }
      if (i >= n) throw syntaxErr('unterminated string', tl);
      i++; add('str', s); continue;
    }
    if (c === '\'') {
      if (src[i + 1] === '\\') { i += 2; const ch = escape(); i++; add('char', ch); continue; }
      const cp = String.fromCodePoint(src.codePointAt(i + 1)!);
      if (src[i + 1 + cp.length] === '\'') { i += 2 + cp.length; add('char', cp); continue; }
      i++; while (i < n && /[A-Za-z0-9_]/.test(src[i])) i++;
      add('life', src.slice(start, i)); continue;
    }
    let p = PUNCT.find(x => src.startsWith(x, i));
    if (!p) { if ('+-*/%^!&|=<>@.,;:#$?~()[]{}'.includes(c)) p = c; else throw syntaxErr(`unexpected character \`${c}\``, tl); }
    i += p.length; add('p', p);
  }
  t.push({ k: 'eof', s: '', line, col: i - ls + 1, pos: n, end: n });
  return t;
}
