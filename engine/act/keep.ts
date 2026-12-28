import { type KeptFetchers, keepFetchers } from './fetchers.ts';
import type { Notice } from './notices.ts';
import type { HearStays, StayEvent } from './stays.ts';
import { type Opening, startInWorker, type ToEngine } from './threads.ts';

/** The worker of the engine, and any other that takes its place. */
export interface KeptWorker {
  /** Says something to the engine. While none runs it goes unheard, because the next one is told it as it starts. */
  say(message: ToEngine): void;
  end(): void;
}

interface Needs {
  /** A canvas that no worker had yet. */
  freshCanvas(): HTMLCanvasElement;
  /** What a worker is told first, at the time at which it starts. */
  opening(): Opening;
  hear(notice: Notice): void;
  readonly onStays?: HearStays;
}

/** A chip that has lasted this long is sound, in milliseconds. If it is lost, another worker is started at once. */
const SOUND = 10_000;
/** The waits before another worker, in milliseconds. They grow from the first to the longest. */
const [FIRST_WAIT, LONGEST_WAIT] = [50, 2_000];

/**
 * Starts the engine in a worker, and starts another when that one loses its chip. After a breakdown the browser gives
 * the old worker no refresh any more, and nobody can tell a breakdown from a mere loss. Decision note D-0051 says so.
 */
export function keepWorker({ freshCanvas, opening, hear, onStays }: Needs): KeptWorker {
  let running: { readonly worker: Worker; readonly port: MessagePort } | undefined;
  /** They go on while one engine takes the place of another. */
  let fetchers: KeptFetchers | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let wait = 0;
  /** Whether the last worker could not be loaded. */
  let isUnloaded = false;
  start();
  return {
    say: (message) => running?.port.postMessage(message),
    end() {
      clearTimeout(timer);
      stop();
      fetchers?.end();
    },
  };

  function start(): void {
    const started = performance.now();
    const broke = (how: string, more: string) => hear({ broken: `The engine ${how}. ${more}` });
    try {
      fetchers ??= keepFetchers(broke);
      const worker = new Worker(new URL('../run/worker.ts', import.meta.url), { type: 'module' });
      const port = startInWorker(freshCanvas(), worker, fetchers.ports());
      running = { worker, port };
      port.postMessage({ opening: opening() } satisfies ToEngine);
      port.onmessage = ({ data }: MessageEvent<Notice | { stayEvent: StayEvent }>) => {
        if (isUnloaded) hear({ line: 'sound' });
        isUnloaded = false;
        if ('stayEvent' in data) {
          tellStays(data.stayEvent);
          return;
        }
        if ('chip' in data && data.chip === 'lost') startAnother(performance.now() - started);
        hear(data);
      };
      port.onmessageerror = () => broke('said something', 'This page cannot read it.');
      worker.onerror = ({ message }) => {
        if (message) return broke('broke', message);
        // A browser that cannot load the worker gives no message. Mostly the line is down, and it may come back.
        isUnloaded = true;
        hear({ line: 'dead', why: 'The engine could not be loaded.' });
        startAnother(0);
      };
    } catch (error) {
      broke('could not be started', error instanceof Error ? error.message : String(error));
    }
  }

  /** One that loses its chip again and again is started less and less often, so that a poor driver is not driven hard. */
  function startAnother(lasted: number): void {
    stop();
    wait = lasted > SOUND ? 0 : longer(wait);
    timer = setTimeout(start, wait);
  }

  /** Ends the worker that runs. What it has said and nobody has heard yet is lost with it. */
  function stop(): void {
    if (!running) return;
    const { worker, port } = running;
    [port.onmessage, worker.onerror] = [null, null];
    port.close();
    worker.terminate();
    running = undefined;
    if (onStays) tellStays({ reset: true });
  }

  function tellStays(event: StayEvent): void {
    try {
      onStays?.(event);
    } catch (error) {
      reportError(error);
    }
  }
}

function longer(wait: number): number {
  return Math.min(Math.max(2 * wait, FIRST_WAIT), LONGEST_WAIT);
}
