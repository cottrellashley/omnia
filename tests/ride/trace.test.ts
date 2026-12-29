import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { busiestIn, longestIn } from '../../tools/ride/trace.ts';

const folder = mkdtempSync(join(tmpdir(), 'omnia-trace-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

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

test('what the busiest thread did is told by function, and a function that calls itself counts once', () => {
  const file = join(folder, 'profile.json');
  const called = (id: number, functionName: string, parent?: number) => {
    return { id, callFrame: { functionName }, ...(parent !== undefined && { parent }) };
  };
  const chunk = (
    id: string,
    nodes: readonly object[],
    samples: readonly number[],
    timeDeltas: readonly number[],
  ) => {
    const data = { cpuProfile: { nodes, samples }, timeDeltas };
    return { ph: 'P', name: 'ProfileChunk', pid: 7, tid: 9, ts: 0, id, args: { data } };
  };
  const root = called(1, '(root)');
  const traceEvents = [
    chunk('0x1', [root, called(2, 'click', 1)], [2, 2], [100, 100]),
    chunk(
      '0x2',
      [root, called(2, '(idle)', 1), called(3, 'turn', 1), called(4, 'plan', 3)],
      [2, 4],
      [9000, 300],
    ),
    // What comes later names only the functions that are new, and goes on from those that were there.
    chunk('0x2', [called(5, 'search', 4), called(6, 'search', 5)], [6, 3], [600, 100]),
  ];
  writeFileSync(file, JSON.stringify({ traceEvents }));
  expect(busiestIn(file)).toEqual([
    '100.0, and 10.0 by itself: turn',
    '90.0, and 30.0 by itself: plan',
    '60.0, and 60.0 by itself: search',
  ]);
});
