import limits from '../../limits/limits.json' with { type: 'json' };
import type { Faults } from './fetcher/faults.ts';
import type { Command, Start } from './fetcher/serve.ts';
import { type Errand, type Fetchers, keyOf, type Told } from './fetching.ts';

/** How many bytes of packed pages are kept, by all workers together. */
const KEPT = limits.memory.page.packedPagesMiB * 2 ** 20;

export interface WorkingFetchers extends Fetchers {
  /** Switches faults on, in place of those that are on. With none given, all is well again. */
  set(faults: Faults): void;
}

/**
 * Shares errands among workers that each call `serve`, by a port to each. Whatever they tell is handed over in one go,
 * because the loader has to know of every page that is here before it asks for more.
 */
export function shareAmong<Unpacked>(
  workers: readonly MessagePort[],
  base: string,
  hear: (news: readonly Told<Unpacked>[]) => void,
): WorkingFetchers {
  const runs = new Map<number, MessagePort>();
  let news: Told<Unpacked>[] = [];
  // A port hands over one message at a time, however many have come. So at the first news a message to oneself goes
  // round, and it goes round again as long as each round brings more.
  const { port1, port2 } = new MessageChannel();
  let gathered = 0;
  port1.onmessage = () => {
    if (news.length > gathered) {
      gathered = news.length;
      port2.postMessage(undefined);
      return;
    }
    const all = news;
    news = [];
    gathered = 0;
    hear(all);
  };
  const tell = (worker: MessagePort, command: Command) => worker.postMessage(command);
  for (const worker of workers) {
    worker.postMessage({ base, keeps: KEPT / workers.length } satisfies Start);
    worker.onmessage = ({ data }: MessageEvent<Told<Unpacked>>) => {
      if (!('here' in data)) runs.delete(data.errand);
      if (news.push(data) === 1) port2.postMessage(undefined);
    };
  }
  return {
    send(errand) {
      const worker = workers[shareOf(errand, workers.length)] as MessagePort;
      runs.set(errand.errand, worker);
      tell(worker, { send: errand });
    },
    callBack(errand) {
      const worker = runs.get(errand);
      runs.delete(errand);
      if (worker) tell(worker, { callBack: errand });
    },
    set(faults) {
      for (const worker of workers) tell(worker, { faults });
    },
  };
}

/** Which worker runs an errand. It is always the same one for a page, because that one may have kept it. */
function shareOf({ get }: Errand, among: number): number {
  let sum = 0;
  for (const letter of 'page' in get ? get.page : keyOf(get))
    sum = (31 * sum + letter.charCodeAt(0)) % 65_521;
  return sum % among;
}
