import type { Holder } from '../../../contract/bridges.ts';
import type { Offset } from '../../../contract/plane.ts';

/*
 * A stretch of a bridge between its recipe and its picture. A page holds it in some hundred bytes (`packed.ts`), and its
 * faces are made out of that by one program (`faces.ts`): in the cook, which counts them, and on the visitor's machine.
 *
 * Every length is in metres. A place is told to the east and to the north of the place of the stretch, and up from the
 * ground there. How far along something lies is counted from the beginning of the whole bridge. So what stands every so many
 * metres goes on from one stretch to the next.
 */
export interface StretchOfBridge {
  /**
   * The middle of its deck, from corner to corner. Where the bridge goes on past an end of the stretch, one more corner says
   * how. So the edges of two stretches meet.
   */
  readonly corners: readonly DeckCorner[];
  /** Which of the corners it begins with, and which it ends with. */
  readonly own: readonly [first: number, last: number];
  /** How far along the bridge the first of all corners lies. */
  readonly begins: number;
  readonly width: number;
  readonly deep: number;
  readonly standsOn: 'posts' | 'walls';
  readonly apart: number;
  readonly towers: 'frames' | 'gates';
  /** Whether cars go over it, so that its deck has lanes. */
  readonly isRoad: boolean;
  /** Whether lamps hang along its cables. */
  readonly isLit: boolean;
  /** How far to the right of the middle each row of cables hangs. */
  readonly aside: readonly number[];
  /** The towers of the whole bridge. */
  readonly stood: readonly Tower[];
  /** What holds the deck of the whole bridge. */
  readonly held: readonly Held[];
  /** A number from 0 to 255 that nothing else follows from. It is the same for all stretches of a bridge. */
  readonly chance: number;
}

/** A place in the middle of a deck: how high the deck lies there, and how high the ground under it does. */
export interface DeckCorner {
  readonly at: Offset;
  readonly up: number;
  readonly ground: number;
}

export interface Tower {
  readonly along: number;
  readonly top: number;
}

/**
 * What holds a deck between two places. A cable, the upper edge of a truss and an arch each go through three heights: at the
 * one end, in the middle, and at the other end. The curve through them is the one that a rope takes which carries the same
 * weight on each metre. Stays run straight from the top of a tower, where they begin, down to the deck.
 */
export interface Held {
  readonly by: Holder;
  readonly from: number;
  readonly to: number;
  readonly highs: readonly [number, number, number];
}

/** How high something that holds a deck lies at a place along the bridge. */
export function highOf({ from, to, highs: [first, middle, last] }: Held, along: number): number {
  const gone = (along - from) / (to - from);
  // The curve of the second degree through all three.
  const left = 1 - gone;
  return first * left * (left - gone) + 4 * middle * left * gone + last * gone * (gone - left);
}
