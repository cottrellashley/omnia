import { vi } from 'vitest';
import type { Notice } from '../../engine/act/notices.ts';
import type { Opening, ToEngine } from '../../engine/act/threads.ts';

/*
 * A page that is made up, for a test in Node: its elements, the size of its place, and the workers that it starts. What
 * a worker is told is written down, and a test says in its place what the engine would.
 */

export interface MadeUpWorker {
  /** The canvas that it was given. */
  readonly canvas: unknown;
  readonly told: ToEngine[];
  /** What it was told first. */
  readonly opening: Opening | undefined;
  readonly isEnded: boolean;
  /** How many ports to fetchers it was given. */
  readonly ports: number;
  tells(...notices: readonly Notice[]): void;
  /** What the browser says of a worker that breaks. */
  breaks(message?: string): void;
}

export interface MadeUpFetcher {
  /** For how many engines it was told to fetch. */
  readonly engines: number;
  readonly isEnded: boolean;
  breaks(message?: string): void;
}

export interface MadeUpPage {
  readonly place: HTMLElement;
  /** Everything that stands in the place, the lowest first. */
  readonly children: unknown[];
  readonly workers: readonly MadeUpWorker[];
  /** The workers that fetch pages. */
  readonly fetchers: readonly MadeUpFetcher[];
  /** What was reported as an error of the page itself. */
  readonly reported: unknown[];
  /** Whose size is watched, if anybody's is. */
  watched(): unknown;
  /** Gives the place another size, in pixels of the page. */
  resize(width: number, height: number): void;
}

interface Settings {
  readonly size?: readonly [width: number, height: number];
  /** How many pixels of the screen lie along one of the page. */
  readonly ratio?: number;
  /** Safari cannot tell the size of anything in pixels of the screen. */
  readonly isSafari?: boolean;
  /** What a browser says that starts no worker. */
  readonly refuses?: string;
  /** Which message comes next: the one that was sent first, or one from each port in turn. A browser may do either. */
  readonly next?: 'first sent' | 'each port in turn';
}

/** Messages that are on their way, each with the port that it goes to. */
type Way = { readonly to: MadeUpPort; readonly data: unknown }[];

/**
 * A port as a browser has them, where each message is a task of its own. Node hands a port up to 1,000 at once, and so
 * the test would see an order that no page has.
 */
class MadeUpPort {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  isClosed = false;
  other: MadeUpPort | undefined;
  readonly #way: Way;
  constructor(way: Way) {
    this.#way = way;
  }
  postMessage(data: unknown): void {
    if (this.other) this.#way.push({ to: this.other, data: structuredClone(data) });
  }
  close(): void {
    this.isClosed = true;
  }
}

interface MadeUpStart {
  readonly canvas: { readonly of: unknown };
  readonly port: MadeUpPort;
  readonly fetchers: readonly MadeUpPort[];
}

const way: Way = [];
let isInTurn = false;

export function madeUpPage({
  size = [400, 300],
  ratio = 2,
  isSafari = false,
  refuses,
  next = 'first sent',
}: Settings = {}): MadeUpPage {
  let [width, height] = size;
  const children: unknown[] = [];
  const workers: MadeUpWorker[] = [];
  const fetchers: MadeUpFetcher[] = [];
  const reported: unknown[] = [];
  let watched: { target: unknown; tell: (entries: unknown[]) => void; box?: string } | undefined;

  const element = () => {
    const canvas = {
      style: {},
      width: 0,
      height: 0,
      getBoundingClientRect: () => ({ width, height }),
      replaceWith: (other: unknown) => children.splice(children.indexOf(canvas), 1, other),
      remove: () => children.splice(children.indexOf(canvas), 1),
      transferControlToOffscreen: () => ({ of: canvas }),
    };
    return canvas;
  };

  class Observer {
    readonly #tell: (entries: unknown[]) => void;
    constructor(tell: (entries: unknown[]) => void) {
      this.#tell = tell;
    }
    observe(target: unknown, options?: { readonly box: string }): void {
      if (options && isSafari) throw new TypeError('This box is not known.');
      watched = { target, tell: this.#tell, ...options };
    }
    disconnect(): void {
      watched = undefined;
    }
  }

  class MadeUp implements MadeUpWorker {
    canvas: unknown;
    isEnded = false;
    readonly told: ToEngine[] = [];
    onerror: ((event: { message?: string }) => void) | null = null;
    /** For how many engines it fetches, if it does that. */
    engines = 0;
    #port: MadeUpPort | undefined;
    constructor(address: URL, options: unknown) {
      if (refuses) throw new Error(refuses);
      if (JSON.stringify(options) !== '{"type":"module"}') throw new Error('It has to be a module.');
      if (address.href.endsWith('/engine/run/worker.ts')) workers.push(this);
      else if (address.href.endsWith('/engine/load/fetcher/worker.ts')) fetchers.push(this);
      else throw new Error(`No worker is at ${address.href}.`);
    }
    postMessage(start: MadeUpStart | { engine: MadeUpPort }): void {
      if ('engine' in start) {
        this.engines += 1;
        return;
      }
      this.canvas = start.canvas.of;
      this.ports = start.fetchers.length;
      this.#port = start.port;
      start.port.onmessage = ({ data }) => this.told.push(data as ToEngine);
    }
    /** How many ports to fetchers it was given. */
    ports = 0;
    get opening(): Opening | undefined {
      const [first] = this.told;
      return first && 'opening' in first ? first.opening : undefined;
    }
    tells(...notices: readonly Notice[]): void {
      for (const notice of notices) this.#port?.postMessage(notice);
    }
    breaks(message?: string): void {
      this.onerror?.({ ...(message !== undefined && { message }) });
    }
    terminate(): void {
      this.isEnded = true;
    }
  }

  class Channel {
    readonly port1 = new MadeUpPort(way);
    readonly port2 = new MadeUpPort(way);
    constructor() {
      [this.port1.other, this.port2.other] = [this.port2, this.port1];
    }
  }

  isInTurn = next === 'each port in turn';
  vi.stubGlobal('MessageChannel', Channel);
  vi.stubGlobal('document', { createElement: element, baseURI: 'https://omnia.test/omnia/' });
  vi.stubGlobal('devicePixelRatio', ratio);
  vi.stubGlobal('ResizeObserver', Observer);
  vi.stubGlobal('Worker', MadeUp);
  vi.stubGlobal('reportError', (error: unknown) => reported.push(error));
  return {
    place: { prepend: (child: unknown) => children.unshift(child) } as unknown as HTMLElement,
    children,
    workers,
    fetchers,
    reported,
    watched: () => watched?.target,
    resize(toWidth, toHeight) {
      [width, height] = [toWidth, toHeight];
      const pixels = { inlineSize: Math.round(width * ratio), blockSize: Math.round(height * ratio) };
      watched?.tell([
        {
          contentRect: { width, height },
          ...(watched.box === 'device-pixel-content-box' && { devicePixelContentBoxSize: [pixels] }),
        },
      ]);
    },
  };
}

/** Lets everything that was said between the page and its workers arrive, and be heard. */
export async function settled(): Promise<void> {
  let before: MadeUpPort | undefined;
  for (;;) {
    await task();
    if (way.length === 0) return;
    // In turn means that another port than the last comes next, where one waits.
    const other = isInTurn ? way.findIndex(({ to }) => to !== before) : 0;
    const [message] = way.splice(Math.max(other, 0), 1);
    before = message?.to;
    if (message && !message.to.isClosed) message.to.onmessage?.({ data: message.data });
  }
}

/** A task of its own, before which all promises that are kept have been seen to. */
function task(): Promise<void> {
  return new Promise((go) => setImmediate(go));
}
