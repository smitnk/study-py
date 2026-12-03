// Public API: runRust(code) -> { stdout, error? }
import { parse } from './parser';
import { check } from './check';
import { Interp, Panic } from './interp';
import { RustErr } from './lexer';

export interface RustError { code: string; line: number; message: string; simple: string; unsupported?: boolean }
export interface RustResult { stdout: string; error?: RustError }

function panicSimple(msg: string): string {
  if (/overflow/.test(msg)) return 'A number went outside the range its type can hold, like an 8-bit counter that rolls over after 255 (and `u32` can never go below 0). Use a bigger or signed type like `i64`, or use `checked_add` / `checked_sub`.';
  if (/divide by zero|divisor of zero/.test(msg)) return 'You divided by zero. That is like a 0 ohm resistor in the bottom of V/R: it has no answer. Check the divisor before you divide.';
  if (/index out of bounds/.test(msg)) return 'You asked for a box that is not in the list. Counting starts at 0, so a list of 3 items has boxes 0, 1 and 2. Check `len()` first.';
  if (/on a `None` value/.test(msg)) return '`unwrap()` found `None` (an empty box) and stopped the program. Use `match` or `if let` to handle the empty case.';
  if (/on an `Err` value/.test(msg)) return '`unwrap()` found an `Err` (a failure signal) and stopped the program. Use `match` to handle the error, or `unwrap_or(...)` for a default value.';
  if (/assertion/.test(msg)) return 'An `assert` check failed: the two sides were not what you promised. Compare `left` and `right` in the message.';
  return 'The program stopped on purpose (a panic). Read the message above to see why.';
}

export function runRust(code: string, opts?: { maxSteps?: number }): RustResult {
  let it: Interp | undefined;
  const fail = (e: RustError, keep: boolean): RustResult => ({ stdout: keep ? it?.out ?? '' : '', error: e });
  try {
    const prog = parse(code);
    check(prog);
    it = new Interp(prog, opts?.maxSteps ?? 2_000_000);
    it.run();
    return { stdout: it.out };
  } catch (x) {
    if (x instanceof Panic) {
      return fail({ code: 'panic', line: x.line, message: `thread 'main' panicked at src/main.rs:${x.line}:${x.col}:\n${x.msg}`, simple: panicSimple(x.msg) }, true);
    }
    if (x instanceof RustErr) {
      const keep = x.code === 'steps' || x.code === 'Err';
      return fail({ code: x.code, line: x.line, message: x.msg, simple: x.simple, ...(x.unsup ? { unsupported: true } : {}) }, keep);
    }
    if (x instanceof RangeError) {
      return fail({ code: 'stack', line: 0, message: "thread 'main' has overflowed its stack\nfatal runtime error: stack overflow", simple: 'The function called itself too many times without stopping, like a mirror facing a mirror. Add a base case that stops the recursion. (Mini Rust also allows only a few hundred nested calls, fewer than real Rust.)' }, true);
    }
    return fail({ code: 'internal', line: 0, message: `Mini Rust internal error: ${(x as Error).message}`, simple: "Mini Rust does not know how to run this yet. Tap 'Run real Rust' (needs internet).", unsupported: true }, false);
  }
}
