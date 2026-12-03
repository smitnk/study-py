// Pyodide in a module Web Worker. Messages in: {id, code, base}. Out: {type:'ready'} | {type:'result', id, stdout, stderr, error?}
let py: any = null;
let out: string[] = [];
let err: string[] = [];

async function init(base: string) {
  const mod = await import(/* @vite-ignore */ base + 'pyodide/pyodide.mjs');
  py = await mod.loadPyodide({ indexURL: base + 'pyodide/' });
  py.setStdout({ batched: (s: string) => out.push(s) });
  py.setStderr({ batched: (s: string) => err.push(s) });
  py.setStdin({ stdin: () => { throw new Error('input() is not supported in this app'); } });
  await py.loadPackage('numpy');
  const src = await (await fetch(base + 'py/micrograd.py')).text();
  py.FS.writeFile('/home/pyodide/micrograd.py', src);
  py.runPython('import sys; sys.path.insert(0, "/home/pyodide")');
}

self.onmessage = async (e: MessageEvent) => {
  const { id, code, base } = e.data;
  try {
    if (!py) { await init(base); postMessage({ type: 'ready' }); }
    out = []; err = [];
    const g = py.globals.get('dict')();
    let error: any;
    try { await py.runPythonAsync(code, { globals: g }); }
    catch (ex: any) { error = String(ex.message ?? ex); }
    g.destroy();
    postMessage({ type: 'result', id, stdout: out.join('\n') + (out.length ? '\n' : ''), stderr: err.join('\n'), traceback: error });
  } catch (ex: any) {
    postMessage({ type: 'result', id, stdout: '', stderr: '', traceback: 'LoadError: ' + (ex?.message ?? ex) });
  }
};
