import type { View } from '../../contract/view.ts';
import type { Action } from './actions.ts';
import type { Notice, Shown } from './notices.ts';

/** The one door to the engine. Whatever is built on it can do what a person can do, and hears what is shown. */
export interface Engine {
  /**
   * Does what a person could do. An action may answer what a picture showed. Such an answer counts for nothing once a
   * person has done something since that picture.
   */
  act(action: Action, answers?: Shown): void;
  /** Hears the engine from now on, until what this gives back is called. */
  listen(hear: Hear): () => void;
  /** Ends the engine, and takes its canvas out of the page. */
  end(): void;
}

/**
 * Told of each notice in turn. It may take its time, and may give a promise. Until it is done it hears nothing more, and
 * then only the last of the pictures that were shown meanwhile.
 */
export type Hear = (notice: Notice) => unknown;

export interface Wanted {
  /** The address of the root of the release. */
  readonly release: string;
  /** What is to be seen first. Where there is none, or where it does not fit the release, its first view is. */
  readonly view?: View;
}

/**
 * Starts the engine in a worker, on a canvas of its own that fills the place it is given. A canvas is replaced after a
 * breakdown of the chip. So whoever listens to the hand of a person listens to the place, and not to the canvas.
 */
export function openEngine(place: HTMLElement, wanted: Wanted): Engine {
  throw new Error(`Not written yet: ${place.id} ${wanted.release}`);
}
