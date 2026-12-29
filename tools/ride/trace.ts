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
  'disabled-by-default-v8.cpu_profiler',
];

interface TraceEvent {
  readonly ph: string;
  readonly name: string;
  readonly pid: number;
  readonly tid: number;
  /** In microseconds, both. */
  readonly ts: number;
  readonly dur?: number;
  /** The same for all that Chrome writes of one and the same thread while it looks what that one runs. */
  readonly id?: string;
  readonly args?: {
    readonly name?: string;
    readonly data?: {
      readonly functionName?: string;
      readonly url?: string;
      /** Which functions called each other, and which of them ran at each look. */
      readonly cpuProfile?: { readonly nodes?: readonly Called[]; readonly samples?: readonly number[] };
      /** How long after the look before each of them was, in microseconds. */
      readonly timeDeltas?: readonly number[];
    };
  };
}

/** A function, as it was called by another. */
interface Called {
  readonly id: number;
  readonly parent?: number;
  readonly callFrame: { readonly functionName: string };
}

function eventsIn(file: string): readonly TraceEvent[] {
  return (JSON.parse(readFileSync(file, 'utf8')) as { traceEvents: readonly TraceEvent[] }).traceEvents;
}

/** What V8 calls the time in which a thread ran nothing of ours. */
const NOT_OURS = ['(root)', '(program)', '(idle)'];

/**
 * What the busiest of the page's workers did, which is the thread of the engine: for each function how many hundredths of
 * its time went into it and all that it called, and how many into itself alone. The dearest come first.
 */
export function busiestIn(file: string, most = 60): readonly string[] {
  const threads = new Map<string, Thread>();
  for (const { id, pid, name, args } of eventsIn(file)) {
    const { cpuProfile, timeDeltas = [] } = args?.data ?? {};
    if (name !== 'ProfileChunk' || !cpuProfile) continue;
    const thread = threads.get(`${pid} ${id}`) ?? { called: new Map(), took: new Map() };
    threads.set(`${pid} ${id}`, thread);
    for (const node of cpuProfile.nodes ?? []) thread.called.set(node.id, node);
    for (const [at, node] of (cpuProfile.samples ?? []).entries()) {
      thread.took.set(node, (thread.took.get(node) ?? 0) + (timeDeltas[at] ?? 0));
    }
  }
  const told = [...threads.values()].map(costOf).sort((one, other) => other.whole - one.whole);
  const engine = told[0];
  if (!engine) return [];
  return [...engine.all]
    .sort(([, one], [, other]) => other - one)
    .slice(0, most)
    .map(([name, took]) => {
      const share = (time: number) => `${((100 * time) / engine.whole).toFixed(1)}`;
      return `${share(took)}, and ${share(engine.own.get(name) ?? 0)} by itself: ${name || 'without a name'}`;
    });
}

/** What was seen of one thread: its functions by number, and how long each was the one that ran. */
interface Thread {
  readonly called: Map<number, Called>;
  readonly took: Map<number, number>;
}

function costOf({ called, took }: Thread) {
  const [own, all] = [new Map<string, number>(), new Map<string, number>()];
  let whole = 0;
  for (const [id, time] of took) {
    const name = called.get(id)?.callFrame.functionName ?? '';
    if (NOT_OURS.includes(name)) continue;
    whole += time;
    own.set(name, (own.get(name) ?? 0) + time);
    // A function that calls itself counts once.
    const names = new Set<string>();
    for (let at = called.get(id); at; at = at.parent === undefined ? undefined : called.get(at.parent)) {
      names.add(at.callFrame.functionName);
    }
    for (const one of names) if (!NOT_OURS.includes(one)) all.set(one, (all.get(one) ?? 0) + time);
  }
  return { whole, own, all };
}

/** One line for each piece of work that took longer than `long` milliseconds, by when it began. */
export function longestIn(file: string, long = 40, most = 40): readonly string[] {
  const traceEvents = eventsIn(file);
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
