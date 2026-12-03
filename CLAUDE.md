# CodeCircuit Academy (repo: study-py)

Offline Android app for learning **Python**, **Rust** and **PyTorch ideas** from zero, for an Electrical Engineer with no CS background and weak English.
The owner has NO PC: everything is built and tested by GitHub Actions; the APK is installed on an Android phone.

## Hard rules
- **Offline first.** No AI, no accounts, no network at runtime, except the optional "Run real Rust (online)" button.
- **Simple English.** Short sentences, 4th-standard words. Every new symbol gets a Symbol Card. Use EE analogies (circuits, registers, signals, resistors, filters).
- **Teaching order in every lesson:** ABC (one symbol) -> word joining (small combos) -> full circuit (small working program).
- **Visual first.** Every lesson has at least one Three.js visual from `src/visuals/` (see `VisualId` in `src/types.ts`).
- **Every lesson ends with a `try` step** the learner runs in the in-app compiler, graded by output.
- Each stage has a **cheat sheet** that replays row by row (typewriter animation, grouped like CREATE / INSPECT / SELECT ...).
- Mobile first: works at 360px wide, big tap targets, dark theme.

## Stack
Vite + TypeScript (no UI framework), Three.js, CodeMirror 6, Pyodide (bundled into the APK, with numpy), Capacitor Android, Vitest.
Progress saved in `localStorage`.

## Layout and owners
- `src/types.ts` — the data contract. Do not change without the orchestrator.
- `src/main.ts`, `src/app/` — app shell, screens, editor, lesson player, cheat-sheet player, progress.
- `src/runners/` — `python.ts` + `python.worker.ts` (Pyodide in a Web Worker, stop/reset), `rust.ts` (mini offline + online Playground).
- `src/rust-mini/` — offline Rust-subset interpreter. API: `runRust(code: string): RustResult`.
- `src/visuals/` — Three.js widgets. API: `mountVisual(el, visual): VisualHandle`.
- `src/content/{python,rust,torch}/` — course data, one file per stage, `index.ts` default-exports a `Course`.
- `public/py/micrograd.py` — tiny autograd engine importable in Python lessons.
- `scripts/fetch-pyodide.mjs` — copies Pyodide core + numpy into `public/pyodide/` (run in CI before build).
- `android/` — Capacitor project. `.github/workflows/android.yml` builds a debug APK artifact.

## APIs
```ts
// src/rust-mini/index.ts
export interface RustError { code: string; line: number; message: string; simple: string; unsupported?: boolean }
export interface RustResult { stdout: string; error?: RustError }
export function runRust(code: string, opts?: { maxSteps?: number }): RustResult;

// src/visuals/index.ts
export interface VisualHandle { next(): boolean; reset(): void; dispose(): void }
export function mountVisual(el: HTMLElement, visual: Visual): VisualHandle;
```

## Mini Rust subset (offline)
Supported: integer types (i8..i64, u8..u64, usize) with overflow panic, f64, bool, char, String, &str; `let`, `mut`, shadowing, type annotations;
arithmetic/comparison/logic/bit ops; `as` casts; `if`/`else` as expression; `loop` (with `break value`), `while`, `for` over `a..b`, `a..=b`, `.iter()`, vec, `.rev()`, `.enumerate()`;
`fn` with params and `->` return, tail expression (a stray `;` gives `()`), `return`; macros `println!`, `print!`, `format!`, `vec!`, `panic!`, `assert!`, `assert_eq!` with `{}`, `{:?}`, `{name}`, `{:.2}`, `{:>5}`;
tuples, arrays `[T; N]`, `Vec` (push, pop, len, get, contains, iter, is_empty, sort, indexing), `String` (from, push_str, push, len, to_string, to_uppercase, chars, contains, trim);
`struct` + `impl` + methods (`&self`, `&mut self`, `Self::new`), `enum` (with data), `match` (literals, ranges, `_`, `|`, bindings, guards, enum/Option/Result patterns), `if let`, `while let`;
`Option`/`Result`, `Some`/`None`/`Ok`/`Err`, `?`, `unwrap`, `expect`, `unwrap_or`, `is_some`; closures `|x| x + 1`; `HashMap` (new, insert, get, contains_key, len) via `use std::collections::HashMap;`; references `&`, `&mut`, deref `*`.
Ownership checks: use-after-move (E0382), assign twice to immutable (E0384), borrow of moved value, mutate through `&` (E0596). Clear friendly errors with line numbers.
Anything else -> `unsupported: true` error that says "Mini Rust does not know this yet. Tap 'Run real Rust' (needs internet)."
Rust `try` exercises in content MUST stay inside this subset.

## Python (offline)
Pyodide in a Web Worker: stdout/stderr captured, line numbers in errors, `input()` not supported (say so), 10 s timeout -> worker reset. numpy available. `import micrograd` available.
Friendly error explainer maps common Python errors (NameError, SyntaxError, IndentationError, TypeError, ZeroDivisionError, IndexError, KeyError) to simple English.

## Verify
`npm run typecheck && npm test && npm run build`. CI also builds the APK.
