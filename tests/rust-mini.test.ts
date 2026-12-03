import { describe, it, expect } from 'vitest';
import { runRust } from '../src/rust-mini';

// Run a program that must succeed and return its stdout.
function out(code: string): string {
  const r = runRust(code);
  if (r.error) throw new Error(`unexpected error ${r.error.code} line ${r.error.line}: ${r.error.message}\nstdout so far: ${r.stdout}`);
  return r.stdout;
}
// Run a program that must fail and return the error (stdout must be empty for compile errors).
function bad(code: string, wantCode: string) {
  const r = runRust(code);
  expect(r.error?.code, JSON.stringify(r)).toBe(wantCode);
  return r.error!;
}

describe('basics', () => {
  it('hello world', () => expect(out('fn main() { println!("Hello, world!"); }')).toBe('Hello, world!\n'));

  it('let, mut, shadowing, blocks', () => {
    expect(out(`fn main() {
      let x = 5; { let x = x * 2; println!("inner {}", x); }
      println!("outer {}", x);
      let x = "now text"; println!("{}", x);
      let mut y = 1; y += 4; y *= 2; println!("{}", y);
    }`)).toBe('inner 10\nouter 5\nnow text\n10\n');
  });

  it('integer division truncates, remainder keeps sign', () =>
    expect(out('fn main() { println!("{} {} {} {}", 7 / 2, -7 / 2, -7 % 3, 7 % -3); }')).toBe('3 -3 -1 1\n'));

  it('float display vs debug', () =>
    expect(out('fn main() { let a = 0.1 + 0.2; println!("{} {:?} {} {:?} {:.2} {} {}", 1.0, 1.0, a, 2.5, 3.14159, 1e21, 7.0 / 2.0); }'))
      .toBe('1 1.0 0.30000000000000004 2.5 3.14 1000000000000000000000 3.5\n'));

  it('rounds like Rust (ties to even) with {:.N}', () =>
    expect(out('fn main() { println!("{:.0} {:.0} {:.1} {:.2}", 0.5, 2.5, 0.25, 2.675); }')).toBe('0 2 0.2 2.67\n'));

  it('format specs: width, align, fill, sign, zero pad', () =>
    expect(out(`fn main() {
      println!("{:>5}|{:<5}|{:^5}|{:05}|{:+}", 42, 42, 42, 42, 42);
      println!("{:>8.2}|{:*^7}|{:<4}|", 3.14159, "ab", "ab");
    }`)).toBe('   42|42   | 42  |00042|+42\n    3.14|**ab***|ab  |\n'));

  it('inline args and positional args', () =>
    expect(out('fn main() { let name = "Ana"; let n = 3; println!("{name} has {n} apples, {0} {0} {1}", n, name); }'))
      .toBe('Ana has 3 apples, 3 3 Ana\n'));

  it('hex, binary, octal', () =>
    expect(out('fn main() { println!("{:x} {:X} {:b} {:#x} {:08b} {:o}", 255, 255, 5, 255, 5, 8); }')).toBe('ff FF 101 0xff 00000101 10\n'));

  it('as casts wrap and truncate', () =>
    expect(out("fn main() { println!(\"{} {} {} {} {}\", 300i32 as u8, -1i32 as u32, 3.99_f64 as i32, 'a' as u8, 97u8 as char); }"))
      .toBe('44 4294967295 3 97 a\n'));

  it('numeric methods and big ints', () =>
    expect(out('fn main() { println!("{} {} {} {:.3} {}", (-5i32).abs(), 2i32.pow(10), 7.max(3), 2.0f64.sqrt(), 10_i64.pow(12)); let big: i64 = 3_000_000_000; let u: usize = 7; println!("{} {}", big * 2, u as f64 / 2.0); }'))
      .toBe('5 1024 7 1.414 1000000000000\n6000000000 3.5\n'));

  it('wrapping / checked / saturating', () =>
    expect(out('fn main() { let a: u8 = 200; let b: u8 = 100; println!("{} {:?} {}", a.wrapping_add(b), a.checked_add(b), a.saturating_add(b)); }')).toBe('44 None 255\n'));
});

describe('control flow', () => {
  it('loop/break value, if expr, for, while, labels, rev', () =>
    expect(out(`fn main() {
      let mut n = 0;
      let r = loop { n += 3; if n > 10 { break n * 2; } };
      let label = if r > 20 { "big" } else { "small" };
      println!("{} {}", r, label);
      let mut total = 0;
      for i in 1..=10 { if i % 2 == 0 { continue; } total += i; }
      println!("{}", total);
      'outer: for i in 0..5 { for j in 0..5 { if i * j == 6 { println!("found {} {}", i, j); break 'outer; } } }
      let mut k = 3; while k > 0 { print!("{} ", k); k -= 1; } println!("liftoff");
      for i in (0..3).rev() { print!("{}", i); } println!();
    }`)).toBe('24 big\n25\nfound 2 3\n3 2 1 liftoff\n210\n'));

  it('while let with pop', () =>
    expect(out('fn main() { let mut stack = vec![1, 2, 3]; while let Some(top) = stack.pop() { print!("{} ", top); } println!("done {}", stack.is_empty()); }'))
      .toBe('3 2 1 done true\n'));

  it('functions, recursion, tail expression', () =>
    expect(out(`fn factorial(n: u64) -> u64 { if n <= 1 { 1 } else { n * factorial(n - 1) } }
      fn fib(n: u32) -> u32 { match n { 0 => 0, 1 => 1, _ => fib(n - 1) + fib(n - 2) } }
      fn add(a: i32, b: i32) -> i32 { a + b }
      fn main() { println!("{} {} {}", factorial(20), fib(15), add(2, 3)); }`)).toBe('2432902008176640000 610 5\n'));

  it('early return and Option', () =>
    expect(out(`fn find(v: &Vec<i32>, t: i32) -> Option<usize> { for (i, x) in v.iter().enumerate() { if *x == t { return Some(i); } } None }
      fn main() { let v = vec![4, 5, 6]; println!("{:?} {:?}", find(&v, 6), find(&v, 1)); }`)).toBe('Some(2) None\n'));

  it('collatz with while and typed u64', () =>
    expect(out('fn main() { let mut n: u64 = 27; let mut steps = 0; while n != 1 { n = if n % 2 == 0 { n / 2 } else { 3 * n + 1 }; steps += 1; } println!("{}", steps); }')).toBe('111\n'));

  it('const and let-else', () =>
    expect(out('const LIMIT: i32 = 3; fn main() { let data = Some(5); let Some(v) = data else { return; }; println!("{}", v + LIMIT); }')).toBe('8\n'));
});

describe('data', () => {
  it('tuples, arrays, Vec', () =>
    expect(out(`fn main() {
      let t = (1, "a", 2.5);
      let (x, y, z) = t;
      println!("{:?} {} {} {}", t, x, y, z);
      let arr = [1, 2, 3, 4];
      let mut v = vec![5, 3, 8];
      v.push(1); v.sort();
      println!("{:?} {:?} {} {}", arr, v, v.len(), arr[2] + v[0]);
      println!("{:?} {:?}", v.get(1), v.get(10));
      println!("{:?}", v.pop());
      let zeros = [0; 3]; println!("{:?} {}", zeros, v.contains(&8));
    }`)).toBe('(1, "a", 2.5) 1 a 2.5\n[1, 2, 3, 4] [1, 3, 5, 8] 4 4\nSome(3) None\nSome(8)\n[0, 0, 0] false\n'));

  it('2D vec and array indexing/assignment', () =>
    expect(out('fn main() { let mut g = vec![vec![0; 3]; 2]; g[1][2] = 7; g[0][0] += 1; println!("{:?}", g); let mut a = [[1, 2], [3, 4]]; a[1][0] = 9; println!("{:?} {}", a, a.len()); }'))
      .toBe('[[1, 0, 0], [0, 0, 7]]\n[[1, 2], [9, 4]] 2\n'));

  it('String methods', () =>
    expect(out(`fn main() {
      let mut s = String::from("hello");
      s.push_str(" world"); s.push('!');
      println!("{} {} {}", s, s.len(), s.to_uppercase());
      let t = "  padded ".trim();
      println!("[{}] {} {}", t, t.contains("add"), s.starts_with("he"));
      let rev: String = "abc".chars().rev().collect();
      let words: Vec<&str> = "a b  c".split_whitespace().collect();
      println!("{} {:?} {}", rev, words, words.len());
      let n = s.len(); let first = &s[0..5]; println!("{} {}", n, first);
      let joined = format!("{}-{}", "x", 5); println!("{}", joined);
      let c = 'z'; println!("{} {} {:?}", c.is_alphabetic(), c.to_ascii_uppercase(), "hi\\n");
    }`)).toBe('hello world! 12 HELLO WORLD!\n[padded] true true\ncba ["a", "b", "c"] 3\n12 hello\nx-5\ntrue Z "hi\\n"\n'));

  it('struct, impl, &self, &mut self, derive Debug/Clone/PartialEq, pretty debug', () =>
    expect(out(`#[derive(Debug, Clone, PartialEq)]
      struct Point { x: i32, y: i32 }
      impl Point {
        fn new(x: i32, y: i32) -> Self { Self { x, y } }
        fn dist2(&self) -> i32 { self.x * self.x + self.y * self.y }
        fn shift(&mut self, dx: i32) { self.x += dx; }
      }
      fn main() {
        let mut p = Point::new(3, 4);
        println!("{}", p.dist2());
        p.shift(2);
        let q = p.clone();
        println!("{:?} {} {}", p, p == q, q.x);
        println!("{:#?}", q);
      }`)).toBe('25\nPoint { x: 5, y: 4 } true 5\nPoint {\n    x: 5,\n    y: 4,\n}\n'));

  it('enum with data and match', () =>
    expect(out(`#[derive(Debug)]
      enum Shape { Circle(f64), Rect { w: f64, h: f64 }, Unit }
      fn area(s: &Shape) -> f64 { match s { Shape::Circle(r) => 3.0 * r * r, Shape::Rect { w, h } => w * h, Shape::Unit => 0.0 } }
      fn main() {
        let shapes = vec![Shape::Circle(2.0), Shape::Rect { w: 2.0, h: 3.5 }, Shape::Unit];
        for s in &shapes { println!("{:?} -> {}", s, area(s)); }
      }`)).toBe('Circle(2.0) -> 12\nRect { w: 2.0, h: 3.5 } -> 7\nUnit -> 0\n'));

  it('match: literals, or, ranges, guards, bindings', () =>
    expect(out(`fn kind(n: i32) -> String {
        match n { 0 => "zero".to_string(), 1 | 2 => "small".to_string(), 3..=9 => "medium".to_string(), x if x < 0 => format!("neg{}", x), _ => "big".to_string() }
      }
      fn main() { for n in [0, 2, 5, -4, 100] { println!("{}", kind(n)); } }`)).toBe('zero\nsmall\nmedium\nneg-4\nbig\n'));

  it('Copy vs move types, clone is deep', () =>
    expect(out(`#[derive(Debug, Clone, Copy)]
      struct P { x: i32 }
      fn main() {
        let a = P { x: 1 }; let mut b = a; b.x = 9; println!("{:?} {:?}", a, b);
        let t = (1, 2); let u = t; println!("{:?} {:?}", t, u);
        let v = vec![1, 2]; let mut w = v.clone(); w.push(3); println!("{:?} {:?}", v, w);
      }`)).toBe('P { x: 1 } P { x: 9 }\n(1, 2) (1, 2)\n[1, 2] [1, 2, 3]\n'));

  it('struct update syntax and nested pretty debug', () =>
    expect(out(`#[derive(Debug, Clone)]
      struct Cfg { name: String, size: u32, tags: Vec<String>, opt: Option<i32> }
      fn main() {
        let a = Cfg { name: "a".to_string(), size: 1, tags: vec!["x".to_string()], opt: Some(2) };
        let b = Cfg { size: 5, ..a.clone() };
        println!("{:?}", b);
        println!("{:#?}", a);
      }`)).toBe('Cfg { name: "a", size: 5, tags: ["x"], opt: Some(2) }\nCfg {\n    name: "a",\n    size: 1,\n    tags: [\n        "x",\n    ],\n    opt: Some(\n        2,\n    ),\n}\n'));

  it('HashMap: insert, entry, get, get_mut, index', () =>
    expect(out(`use std::collections::HashMap;
      fn main() {
        let mut m: HashMap<String, i32> = HashMap::new();
        m.insert("a".to_string(), 1);
        m.insert(String::from("b"), 2);
        *m.entry("a".to_string()).or_insert(0) += 10;
        *m.entry("c".to_string()).or_insert(0) += 1;
        println!("{} {} {:?} {:?}", m.len(), m.contains_key("b"), m.get("a"), m.get("z"));
        let mut keys: Vec<&String> = m.keys().collect(); keys.sort();
        println!("{:?}", keys);
        if let Some(x) = m.get_mut("b") { *x += 5; }
        println!("{}", m["b"]);
      }`)).toBe('3 true Some(11) None\n["a", "b", "c"]\n7\n'));
});

describe('options, results, closures, references', () => {
  it('Option / Result / ? / parse', () =>
    expect(out(`fn half(n: i32) -> Option<i32> { if n % 2 == 0 { Some(n / 2) } else { None } }
      fn parse_sum(a: &str, b: &str) -> Result<i32, std::num::ParseIntError> { let x = a.parse::<i32>()?; let y: i32 = b.parse()?; Ok(x + y) }
      fn main() {
        println!("{:?} {:?}", half(10), half(7));
        println!("{}", half(8).unwrap_or(0) + half(3).unwrap_or(-1));
        println!("{:?}", parse_sum("4", "5"));
        match parse_sum("4", "x") { Ok(v) => println!("ok {}", v), Err(e) => println!("bad: {}", e) }
        if let Some(h) = half(20) { println!("half {}", h); }
        println!("{:?} {:?} {:?}", "42".parse::<i32>(), "abc".parse::<i32>(), "3.5".parse::<f64>());
      }`)).toBe('Some(5) None\n3\nOk(9)\nbad: invalid digit found in string\nhalf 10\nOk(42) Err(ParseIntError { kind: InvalidDigit }) Ok(3.5)\n'));

  it('closures and iterator adapters', () =>
    expect(out(`fn main() {
      let v = vec![1, 2, 3, 4, 5, 6];
      let sq: Vec<i32> = v.iter().map(|x| x * x).collect();
      let ev: Vec<i32> = v.iter().filter(|&&x| x % 2 == 0).cloned().collect();
      let sum: i32 = v.iter().sum();
      let add = |a: i32, b: i32| a + b;
      let k = 10; let addk = |x| x + k;
      println!("{:?} {:?} {} {} {}", sq, ev, sum, add(2, 3), addk(5));
      println!("{:?} {:?}", v.iter().max(), v.iter().position(|&x| x == 4));
      println!("{}", v.iter().any(|&x| x > 5));
      for (i, x) in v.iter().enumerate().skip(4) { println!("{} {}", i, x); }
    }`)).toBe('[1, 4, 9, 16, 25, 36] [2, 4, 6] 21 5 15\nSome(6) Some(3)\ntrue\n4 5\n5 6\n'));

  it('references: &mut scalars, &Vec, &mut Vec', () =>
    expect(out(`fn inc(n: &mut i32) { *n += 1; }
      fn swap(a: &mut i32, b: &mut i32) { let t = *a; *a = *b; *b = t; }
      fn total(v: &Vec<i32>) -> i32 { let mut s = 0; for x in v { s += x; } s }
      fn push_two(v: &mut Vec<i32>) { v.push(2); v.push(3); }
      fn main() {
        let mut a = 1; let mut b = 5;
        inc(&mut a); swap(&mut a, &mut b);
        let mut v = vec![1];
        push_two(&mut v);
        let r = &v;
        println!("{} {} {} {}", a, b, total(r), r.len());
      }`)).toBe('5 2 6 3\n'));

  it('match on &mut self enum payload', () =>
    expect(out(`enum C { A(i32), B }
      impl C { fn bump(&mut self) { match self { C::A(n) => *n += 1, C::B => {} } } fn get(&self) -> i32 { match self { C::A(n) => *n, C::B => -1 } } }
      fn main() { let mut c = C::A(1); c.bump(); c.bump(); let d = C::B; println!("{} {}", c.get(), d.get()); }`)).toBe('3 -1\n'));

  it('sort_by, sort, sort_by_key', () =>
    expect(out(`fn main() {
      let mut f = vec![2.5, -1.0, 9.75]; f.sort_by(|a, b| a.partial_cmp(b).unwrap()); println!("{:?}", f);
      let mut w = vec!["pear", "fig", "apple"]; w.sort(); println!("{:?}", w);
      w.sort_by_key(|s| s.len()); println!("{:?}", w);
    }`)).toBe('[-1.0, 2.5, 9.75]\n["apple", "fig", "pear"]\n["fig", "pear", "apple"]\n'));

  it('String == &str, Vec == array, fn pointers, tuple-variant rest pattern', () =>
    expect(out(`enum S { Rect(i32, i32), Dot }
      fn apply(f: fn(i32) -> i32, x: i32) -> i32 { f(x) }
      fn dbl(x: i32) -> i32 { x * 2 }
      fn main() {
        let s = String::from("a"); println!("{} {}", s == "a", vec![1, 2] == [1, 2]);
        println!("{} {}", apply(dbl, 4), apply(|x| x + 1, 4));
        match S::Rect(1, 2) { S::Rect(..) => println!("rect"), S::Dot => {} }
      }`)).toBe('true true\n8 5\nrect\n'));

  it('assert passes, matches!, byte char math', () =>
    expect(out("fn main() { assert!(1 < 2); assert_eq!(2 + 2, 4); println!(\"{} {}\", matches!(Some(3), Some(x) if x > 2), (b'a' + 2) as char); }")).toBe('true c\n'));
});

describe('runtime panics', () => {
  it('u8 overflow panics, stdout kept, real message format', () => {
    const r = runRust(`fn main() {
      let mut x: u8 = 250;
      for _ in 0..10 { println!("{}", x); x += 1; }
    }`);
    expect(r.stdout).toBe('250\n251\n252\n253\n254\n255\n');
    expect(r.error?.code).toBe('panic');
    expect(r.error?.line).toBe(3);
    expect(r.error?.message).toMatch(/^thread 'main' panicked at src\/main\.rs:3:\d+:\nattempt to add with overflow$/);
  });

  it('i32 multiply overflow and exact column', () => {
    const r = runRust('fn sq(a: i32) -> i32 { a * a }\nfn main() { println!("{}", sq(100000)); }');
    expect(r.error?.message).toBe("thread 'main' panicked at src/main.rs:1:24:\nattempt to multiply with overflow");
  });

  it('divide by zero', () => {
    const r = runRust('fn div(a: i32, b: i32) -> i32 { a / b }\nfn main() { println!("start"); println!("{}", div(1, 0)); }');
    expect(r.stdout).toBe('start\n');
    expect(r.error?.message).toContain('attempt to divide by zero');
  });

  it('index out of bounds, unwrap None, custom panic, assert_eq', () => {
    expect(runRust('fn main() { let v = vec![1, 2, 3]; let i = 7; println!("{}", v[i]); }').error?.message).toContain('index out of bounds: the len is 3 but the index is 7');
    expect(runRust('fn main() { let o: Option<i32> = None; o.unwrap(); }').error?.message).toContain('called `Option::unwrap()` on a `None` value');
    expect(runRust('fn main() { panic!("boom {}", 7); }').error?.message).toBe("thread 'main' panicked at src/main.rs:1:13:\nboom 7");
    expect(runRust('fn main() { assert_eq!(1 + 1, 3); }').error?.message).toContain('assertion `left == right` failed\n  left: 2\n right: 3');
  });

  it('step limit', () => {
    const r = runRust('fn main() { let mut i = 0; loop { i += 1; } }', { maxSteps: 5000 });
    expect(r.error?.message).toBe('Program ran too long (infinite loop?)');
  });
});

describe('compile errors (no stdout)', () => {
  it('E0382 use after move (let)', () => {
    const r = runRust('fn main() {\n    println!("before");\n    let s = String::from("hi");\n    let t = s;\n    println!("{}", s);\n}');
    expect(r.stdout).toBe('');
    expect(r.error).toMatchObject({ code: 'E0382', line: 5, message: 'borrow of moved value: `s`' });
    expect(r.error?.simple).toBe('You gave the box `s` to `t` on line 4. Like moving a wire to a new terminal: the old terminal is now empty. Use `t`, or write `s.clone()` to make a copy.');
  });

  it('E0382 moved into function twice', () => {
    const e = bad('fn take(s: String) { println!("{}", s); }\nfn main() { let s = String::from("a"); take(s); take(s); }', 'E0382');
    expect(e.message).toBe('use of moved value: `s`');
  });

  it('E0382 moved in loop', () => {
    const e = bad('fn eat(s: String) { println!("{}", s); }\nfn main() {\n    let s = String::from("x");\n    for _ in 0..2 {\n        eat(s);\n    }\n}', 'E0382');
    expect(e.line).toBe(5);
    expect(e.message).toContain('previous iteration of loop');
  });

  it('no false E0382 for moves followed by break, branches, clones, copies', () => {
    expect(out(`fn eat(s: String) { println!("{}", s); }
      fn main() {
        let s = String::from("x");
        loop { eat(s); break; }
        let a = String::from("y");
        if true { eat(a); } else { println!("{}", a); }
        let b = String::from("z"); eat(b.clone()); eat(b);
        let n = 5; let m = n; println!("{} {}", n, m);
      }`)).toBe('x\ny\nz\nz\n5 5\n');
  });

  it('E0384 assign twice', () => {
    const e = bad('fn main() { let x = 5; x = 6; println!("{}", x); }', 'E0384');
    expect(e.message).toBe('cannot assign twice to immutable variable `x`');
  });

  it('E0596 push on non-mut binding, and through & reference', () => {
    expect(bad('fn main() { let v = Vec::new(); v.push(1); println!("{:?}", v); }', 'E0596').message).toBe('cannot borrow `v` as mutable, as it is not declared as mutable');
    expect(bad('fn add(v: &Vec<i32>) { v.push(1); }\nfn main() { let mut v = vec![1]; add(&v); }', 'E0596').message).toContain('behind a `&` reference');
    expect(bad('struct C { n: i32 }\nimpl C { fn inc(&mut self) { self.n += 1; } }\nfn main() { let c = C { n: 0 }; c.inc(); }', 'E0596').message).toContain('not declared as mutable');
  });

  it('E0308 stray semicolon in tail', () => {
    const e = bad('fn add(a: i32, b: i32) -> i32 {\n    a + b;\n}\nfn main() { println!("{}", add(1, 2)); }', 'E0308');
    expect(e.simple).toBe('A `;` at the end turns the answer into nothing `()`. Remove the last `;`.');
    expect(e.line).toBe(1);
  });

  it('E0308 let annotation, if/else arms, String vs &str', () => {
    expect(bad('fn main() { let x: i32 = "hello"; }', 'E0308').message).toContain('expected `i32`, found `&str`');
    expect(bad('fn main() { let x = if true { 1 } else { "no" }; }', 'E0308').message).toContain('incompatible types');
    expect(bad('fn main() { let s: String = "hi"; }', 'E0308').simple).toContain('String::from');
    expect(bad('fn main() { let f: f64 = 5; }', 'E0308').simple).toContain('5.0');
  });

  it('E0425 unknown variable (with suggestion) and function', () => {
    const e = bad('fn main() { let count = 1; println!("{}", cuont); }', 'E0425');
    expect(e.message).toBe('cannot find value `cuont` in this scope');
    expect(e.simple).toContain('`count`');
    expect(bad('fn main() { let x = foo(1); }', 'E0425').message).toBe('cannot find function `foo` in this scope');
  });

  it('E0277 Display on struct / Debug without derive / mixed int and float', () => {
    expect(bad('struct P { x: i32 }\nfn main() { let p = P { x: 1 }; println!("{}", p); }', 'E0277').message).toBe('`P` doesn\'t implement `std::fmt::Display`');
    expect(bad('struct P { x: i32 }\nfn main() { let p = P { x: 1 }; println!("{:?}", p); }', 'E0277').message).toBe('`P` doesn\'t implement `Debug`');
    expect(bad('fn main() { let x: i32 = 5; let y = x * 2.0; }', 'E0277').message).toBe('cannot multiply `i32` by `{float}`');
  });

  it('E0004 missing match arm, E0061 wrong arg count, E0599 clone w/o derive, E0433 missing use', () => {
    expect(bad('enum D { N, S, E }\nfn main() { let d = D::N; match d { D::N => {}, D::S => {} } }', 'E0004').message).toContain('`D::E` not covered');
    expect(bad('fn add(a: i32, b: i32) -> i32 { a + b }\nfn main() { add(1); }', 'E0061').message).toBe('this function takes 2 arguments but 1 argument was supplied');
    expect(bad('struct P { x: i32 }\nfn main() { let p = P { x: 1 }; let q = p.clone(); }', 'E0599').simple).toContain('#[derive(Clone)]');
    expect(bad('fn main() { let m: HashMap<String, i32> = HashMap::new(); }', 'E0412').simple).toContain('use std::collections::HashMap;');
  });
});

describe('syntax errors', () => {
  it('missing semicolon points at the previous line', () => {
    const e = bad('fn main() {\n    let x = 5\n    println!("{}", x);\n}', 'syntax');
    expect(e.line).toBe(2);
  });
});

describe('unsupported features', () => {
  const sup = (code: string, what: string) => {
    const r = runRust(code);
    expect(r.stdout).toBe('');
    expect(r.error).toMatchObject({ code: 'unsupported', unsupported: true });
    expect(r.error?.simple).toBe(`Mini Rust does not know \`${what}\` yet. Tap 'Run real Rust' (needs internet).`);
  };
  it('trait definition', () => sup('trait Speak { fn speak(&self); }\nfn main() { println!("hi"); }', 'traits'));
  it('impl Trait for Type', () => sup('struct A;\nimpl Show for A { fn show(&self) {} }\nfn main() {}', 'traits (`impl Trait for Type`)'));
  it('generic functions, Box, lifetimes, modules', () => {
    sup('fn id<T>(x: T) -> T { x }\nfn main() {}', 'generics (`fn name<T>`)');
    sup('fn main() { let b: Box<i32> = Box::new(1); }', 'Box');
    sup("fn f<'a>(x: &'a str) -> &'a str { x }\nfn main() {}", 'lifetimes');
    sup('mod m { pub fn f() {} }\nfn main() {}', 'modules (`mod`)');
  });
  it('unsupported macros and std imports', () => {
    sup('fn main() { let x = write!(s, "a"); }', 'write!');
    sup('use std::io;\nfn main() {}', 'use std::io');
  });
});
