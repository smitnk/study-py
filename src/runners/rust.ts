import { CapacitorHttp, Capacitor } from '@capacitor/core';
import { runRust, type RustResult } from '../rust-mini';

export const runRustOffline = (code: string): RustResult => runRust(code);

export async function runRustOnline(code: string): Promise<{ stdout: string; stderr: string; ok: boolean }> {
  const url = 'https://play.rust-lang.org/execute';
  const data = { channel: 'stable', mode: 'debug', edition: '2024', crateType: 'bin', tests: false, code, backtrace: false };
  try {
    let j: any;
    if (Capacitor.isNativePlatform()) {
      const r = await CapacitorHttp.post({ url, headers: { 'Content-Type': 'application/json' }, data });
      j = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    } else {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      j = await r.json();
    }
    return { ok: !!j.success, stdout: j.stdout ?? '', stderr: j.stderr ?? '' };
  } catch {
    return { ok: false, stdout: '', stderr: 'No internet. Real Rust needs internet. Use "Run (offline mini)" instead.' };
  }
}
