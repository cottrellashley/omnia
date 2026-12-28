/**
 * Where the engine runs. In a worker it goes on drawing while the page is busy. In the page it serves a browser that
 * cannot draw from a worker.
 */
export type Thread = 'worker' | 'page';

/** What the page gives the engine to start with: a canvas to draw on, and a port to talk to the page through. */
export interface Start {
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  readonly port: MessagePort;
}

/** Starts the engine in a worker, which must call `whenStarted`. Gives back the port to talk to it through. */
export function startInWorker(canvas: HTMLCanvasElement, worker: Worker): MessagePort {
  const { port1, port2 } = new MessageChannel();
  const offscreen = canvas.transferControlToOffscreen();
  worker.postMessage({ canvas: offscreen, port: port2 } satisfies Start, [offscreen, port2]);
  return port1;
}

/** Starts the engine in the page. The page talks to it in the same way as to one in a worker. */
export function startInPage(canvas: HTMLCanvasElement, run: (start: Start) => void): MessagePort {
  const { port1, port2 } = new MessageChannel();
  run({ canvas, port: port2 });
  return port1;
}

/** Called in a worker: runs the engine once the page has started it. */
export function whenStarted(run: (start: Start) => void): void {
  addEventListener('message', ({ data }: MessageEvent<Start>) => run(data), { once: true });
}
