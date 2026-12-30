import type { Theme } from '../../contract/theme.ts';
import type { Action } from './actions.ts';

/**
 * Where the engine runs. In a worker it goes on drawing while the page is busy. In the page it serves a browser that
 * cannot draw from a worker.
 */
export type Thread = 'worker' | 'page';

/** What the page gives the engine to start with. */
export interface Start {
  /** The canvas to draw on. */
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  /** A port to talk to the page through. */
  readonly port: MessagePort;
  /** A port to each worker that fetches pages. The rig has none, because it draws what it has made itself. */
  readonly fetchers: readonly MessagePort[];
}

/** The size of the picture on the screen, in pixels. */
export interface Size {
  readonly across: number;
  readonly down: number;
}

/** An action on its way to the engine. */
export interface Asked<Of extends Action = Action> {
  readonly action: Of;
  /** The page counts its actions, so that the engine can say which of them it has done. */
  readonly number: number;
  /** The picture that the action answers. It counts for nothing once a person has done something since. */
  readonly answers?: number;
}

/** A tiled height survey, in Terrarium PNGs at {base}/{level}/{column}/{row}.png. */
export interface Terrain {
  readonly thing: string;
  readonly base: string;
  /** Low resolution whole-body elevation, and optional maps in the plates' own coordinates. */
  readonly survey?: { readonly url: string; readonly columns: number; readonly rows: number };
  readonly ages?: {
    readonly url: string;
    readonly columns: number;
    readonly rows: number;
    readonly count: number;
    readonly firstDay: number;
    readonly stepDays: number;
  };
}

/** What the page says first. */
export interface Opening {
  /** The address of the folder of the release, which bears its name. */
  readonly release: string;
  readonly terrain?: Terrain;
  readonly size: Size;
  /** What is to be done before anything is shown. A link stands here, or what stood before a breakdown. */
  readonly first: readonly Asked[];
  /** The number of the last picture that was shown. After a breakdown the pictures are counted on from there. */
  readonly picture: number;
  /** What the pictures are drawn in. */
  readonly theme: Theme;
  /** Nothing moves on the beat, for a visitor who asks for less motion. */
  readonly isStill?: true;
  /** The page draws the picture and uses the worker's pages of stays. The worker opens no chip of its own. */
  readonly followStays?: true;
  readonly deferForms?: true;
}

/** What the page says to the engine. */
export type ToEngine =
  { readonly opening: Opening } | Asked | { readonly size: Size } | { readonly theme: Theme };

/** Starts the engine in a worker, which must call `whenStarted`. Gives back the port to talk to it through. */
export function startInWorker(
  canvas: HTMLCanvasElement,
  worker: Worker,
  fetchers: readonly MessagePort[] = [],
): MessagePort {
  const { port1, port2 } = new MessageChannel();
  const offscreen = canvas.transferControlToOffscreen();
  const start: Start = { canvas: offscreen, port: port2, fetchers };
  worker.postMessage(start, [offscreen, port2, ...fetchers]);
  return port1;
}

/** Starts the engine in the page. The page talks to it in the same way as to one in a worker. */
export function startInPage(canvas: HTMLCanvasElement, run: (start: Start) => void): MessagePort {
  const { port1, port2 } = new MessageChannel();
  run({ canvas, port: port2, fetchers: [] });
  return port1;
}
