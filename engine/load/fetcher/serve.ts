import type { Errand } from '../fetching.ts';
import { type Faults, withFaults } from './faults.ts';
import { type Form, makeFetcher } from './fetcher.ts';
import { Kept } from './kept.ts';
import { filesUnder } from './source.ts';

/** What a worker that fetches is told by whoever started it: an engine to fetch for, by a port. */
export interface Newcomer {
  readonly engine: MessagePort;
}

/** What it is told by that engine first. */
export interface Start {
  /** The address that the pages lie under. */
  readonly base: string;
  /** How many bytes of packed pages it keeps at most. */
  readonly keeps: number;
}

/** What it is told by the engine from then on. */
export type Command = { readonly send: Errand } | { readonly callBack: number } | { readonly faults: Faults };

/**
 * Called in a worker of its own: fetches, checks and unpacks pages for an engine. An engine that loses its chip ends
 * with its worker, and another takes its place (D-0051). This one goes on, and still has the pages that it kept.
 */
export function serve<Unpacked>(form: Form<Unpacked>): void {
  let kept: Kept | undefined;
  addEventListener('message', ({ data: { engine } }: MessageEvent<Newcomer>) => {
    const start = ({ data: { base, keeps } }: MessageEvent<Start>) => {
      kept ??= new Kept(keeps);
      const source = withFaults(filesUnder(base));
      const tell = (told: unknown, given: Transferable[]) => engine.postMessage(told, given);
      const fetcher = makeFetcher({ source, form, kept, tell });
      engine.addEventListener('message', ({ data }: MessageEvent<Command>) => {
        if ('send' in data) fetcher.send(data.send);
        else if ('callBack' in data) fetcher.callBack(data.callBack);
        else source.set(data.faults);
      });
    };
    engine.addEventListener('message', start, { once: true });
    engine.start();
  });
}
