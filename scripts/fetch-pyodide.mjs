// Copies Pyodide core from node_modules, then downloads numpy wheels from the CDN.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = 'node_modules/pyodide';
const out = 'public/pyodide';
if (!existsSync(src)) { console.error('pyodide not installed. Run npm ci first.'); process.exit(1); }
mkdirSync(out, { recursive: true });
const keep = /^(pyodide(\.asm)?\.(m?js|wasm)|python_stdlib\.zip|pyodide-lock\.json)$/;
for (const f of readdirSync(src).filter((f) => keep.test(f))) cpSync(join(src, f), join(out, f));
console.log('Copied core files to', out);

const lock = JSON.parse(readFileSync(join(out, 'pyodide-lock.json'), 'utf8'));
const version = JSON.parse(readFileSync(new URL('../node_modules/pyodide/package.json', import.meta.url), 'utf8')).version;
const need = new Set();
const add = (n) => {
  n = n.toLowerCase();
  if (need.has(n)) return;
  const p = lock.packages[n];
  if (!p) throw new Error('package not in lock: ' + n);
  need.add(n);
  (p.depends || []).forEach(add);
};
add('numpy');
try {
  for (const n of need) {
    const file = lock.packages[n].file_name;
    const dest = join(out, file);
    if (existsSync(dest)) continue;
    const url = `https://cdn.jsdelivr.net/pyodide/v${version}/full/${file}`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
    writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
    console.log('Downloaded', file);
  }
} catch (e) {
  console.error('\nERROR: could not download numpy wheel from jsdelivr:', e.message);
  console.error('Python will work, but "import numpy" will fail offline. Check your network and run: npm run fetch-pyodide');
  process.exit(1);
}
