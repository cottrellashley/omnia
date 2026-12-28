import type { Action } from './actions.ts';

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

/** The size of the picture on the screen, in pixels. */
export interface Size {
  readonly across: number;
  readonly down: number;
}

/** An action on its way to the engine. */
export interface Asked {
  readonly action: Action;
  /** The page counts its actions, so that the engine can say which of them it has done. */
  readonly number: number;
  /** The picture that the action answers. It counts for nothing once a person has done something since. */
  readonly answers?: number;
}

/** What the page says first. */
export interface Opening {
  /** Where the root of the release lies. */
  readonly release: string;
  readonly size: Size;
  /** What is to be done before anything is shown. A link stands here, or what stood before a breakdown. */
  readonly first: readonly Asked[];
  /** The number of the last picture that was shown. After a breakdown the pictures are counted on from there. */
  readonly picture: number;
}

/** What the page says to the engine. */
export type ToEngine = { readonly opening: Opening } | Asked | { readonly size: Size };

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
