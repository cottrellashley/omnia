import { readFileSync } from 'node:fs';

/* What held a thread of the browser for long, out of a trace that Chrome wrote. */

/** The parts of Chrome that are written down: what each thread does, and which function of ours it runs. */
export const CATEGORIES = [
  'toplevel',
  'devtools.timeline',
  'v8.execute',
  'blink.user_timing',
  'gpu',
  'webgpu',
];

interface TraceEvent {
  readonly ph: string;
  readonly name: string;
  readonly pid: number;
  readonly tid: number;
  /** In microseconds, both. */
  readonly ts: number;
  readonly dur?: number;
  readonly args?: {
    readonly name?: string;
    readonly data?: { readonly functionName?: string; readonly url?: string };
  };
}

/** One line for each piece of work that took longer than `long` milliseconds, by when it began. */
export function longestIn(file: string, long = 40, most = 40): readonly string[] {
  const { traceEvents } = JSON.parse(readFileSync(file, 'utf8')) as { traceEvents: readonly TraceEvent[] };
  const names = new Map<string, string>();
  for (const { ph, name, pid, tid, args } of traceEvents) {
    if (ph !== 'M' || !args?.name) continue;
    if (name === 'process_name') names.set(`${pid}`, args.name);
    if (name === 'thread_name') names.set(`${pid} ${tid}`, args.name);
  }
  const whole = traceEvents.filter(({ ph }) => ph === 'X');
  const began = whole.reduce((first, { ts }) => Math.min(first, ts), Number.POSITIVE_INFINITY);

  // Work that fills nearly all of the work around it is told with it, in one line.
  const pieces: { who: string; ts: number; dur: number; what: string[] }[] = [];
  for (const { name, pid, tid, ts, dur = 0, args } of whole.toSorted((one, other) => one.ts - other.ts)) {
    if (dur < 1000 * long) continue;
    const who = `${names.get(`${pid}`)} / ${names.get(`${pid} ${tid}`)}`;
    const { functionName, url } = args?.data ?? {};
    const what = [name, functionName, url?.split('/').at(-1)].filter(Boolean).join(' ');
    const around = pieces.findLast((piece) => piece.who === who && ts < piece.ts + piece.dur);
    if (around && dur > 0.9 * around.dur) around.what.push(what);
    else pieces.push({ who, ts, dur, what: [what] });
  }
  return pieces
    .toSorted((one, other) => other.dur - one.dur)
    .slice(0, most)
    .toSorted((one, other) => one.ts - other.ts)
    .map(({ who, ts, dur, what }) => {
      const at = `${((ts - began) / 1000).toFixed(0)} ms`;
      return `${at}: ${(dur / 1000).toFixed(0)} ms, ${who}, ${[...new Set(what)].join(' > ')}`;
    });
}
