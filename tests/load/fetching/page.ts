import type { Faults } from '../../../engine/load/fetcher/faults.ts';
import type { Newcomer } from '../../../engine/load/fetcher/serve.ts';
import { shareAmong, type WorkingFetchers } from '../../../engine/load/fetchers.ts';
import type { Errand, Failure, Told } from '../../../engine/load/fetching.ts';
import type { MadeUp } from '../made-up-pages.ts';

/** What became of one errand. */
export interface Outcome {
  readonly words?: string;
  readonly cameOverLine?: boolean;
  readonly failed?: Failure;
}

/** What a test can do with the page, from outside the browser. */
export interface FetchingPage {
  /** Starts fresh workers, which have kept nothing, in place of those before, and an engine that they fetch for. */
  start(base: string, workers: number): void;
  /** Puts another engine in the place of the one before, as after a breakdown of the chip. The workers go on. */
  replaceEngine(base: string): void;
  /**
   * Sends errands, holds this thread for so many ms, and waits until each has its outcome. It also says how many
   * pieces of news were handed over the first time.
   */
  run(gets: readonly Errand['get'][], how?: { from?: Errand['from']; holdMs?: number }): Promise<Ran>;
  set(faults: Faults): void;
  /** How many errands have no outcome yet. */
  open(): number;
}

export interface Ran {
  readonly outcomes: readonly Outcome[];
  readonly firstNews: number;
}

declare global {
  var fetching: FetchingPage;
}

let workers: Worker[] = [];
let fetchers: WorkingFetchers | undefined;
let errands = 0;
let hear: (news: readonly Told<MadeUp>[]) => void = () => {};
const outcomes = new Map<number, Outcome>();
const open = new Set<number>();

globalThis.fetching = {
  start(base, count) {
    for (const worker of workers) worker.terminate();
    workers = Array.from({ length: count }, () => {
      return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    });
    this.replaceEngine(base);
  },
  replaceEngine(base) {
    const ports = workers.map((worker) => {
      const { port1, port2 } = new MessageChannel();
      worker.postMessage({ engine: port2 } satisfies Newcomer, [port2]);
      return port1;
    });
    fetchers = shareAmong<MadeUp>(ports, base, (news) => hear(news));
  },
  run(gets, { from = 'anywhere', holdMs = 0 } = {}) {
    return new Promise((done) => {
      let firstNews = 0;
      hear = (news) => {
        firstNews ||= news.length;
        for (const one of news) note(one);
        if (open.size === 0) done({ outcomes: own.map((errand) => outcomes.get(errand) ?? {}), firstNews });
      };
      const own = gets.map((get) => {
        errands += 1;
        open.add(errands);
        fetchers?.send({ errand: errands, get, from });
        return errands;
      });
      const until = performance.now() + holdMs;
      while (performance.now() < until);
    });
  },
  set: (faults) => fetchers?.set(faults),
  open: () => open.size,
};

function note(one: Told<MadeUp>): void {
  const before = outcomes.get(one.errand);
  if ('here' in one) outcomes.set(one.errand, { ...before, cameOverLine: one.cameOverLine });
  else {
    open.delete(one.errand);
    // The letters are handed over and not copied, so the page can read them only if they have come.
    const what =
      'failed' in one ? { failed: one.failed } : { words: new TextDecoder().decode(one.unpacked.letters) };
    outcomes.set(one.errand, { ...before, ...what });
  }
}
