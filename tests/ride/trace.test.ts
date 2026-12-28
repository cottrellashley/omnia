import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { longestIn } from '../../tools/ride/trace.ts';

const folder = mkdtempSync(join(tmpdir(), 'omnia-trace-'));
afterEach(() => rmSync(folder, { recursive: true, force: true }));

test('long work is told in its order, with what it was made of, and short work is not', () => {
  const file = join(folder, 'trace.json');
  const work = (name: string, ts: number, dur: number, data?: object) => {
    return { ph: 'X', name, pid: 7, tid: 1, ts, dur, args: { data } };
  };
  const traceEvents = [
    { ph: 'M', name: 'process_name', pid: 7, tid: 0, ts: 0, args: { name: 'Renderer' } },
    { ph: 'M', name: 'thread_name', pid: 7, tid: 1, ts: 0, args: { name: 'Worker' } },
    work('Task', 1_000_000, 90_000),
    work('FunctionCall', 1_001_000, 88_000, { functionName: 'turn', url: 'http://here/assets/worker.js' }),
    work('GC', 1_002_000, 45_000),
    work('Task', 500_000, 41_000),
    work('Task', 400_000, 39_000),
  ];
  writeFileSync(file, JSON.stringify({ traceEvents }));
  expect(longestIn(file)).toEqual([
    '100 ms: 41 ms, Renderer / Worker, Task',
    '600 ms: 90 ms, Renderer / Worker, Task > FunctionCall turn worker.js',
    '602 ms: 45 ms, Renderer / Worker, GC',
  ]);
});
