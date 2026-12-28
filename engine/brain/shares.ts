import type { Window } from '../../contract/view.ts';
import type { Spot } from '../plan/plan.ts';
import { plain, times, type Vector } from './vectors.ts';

/* A plan tells every length as a share of the width of the view, which is the short side of the picture. */

/** How far a picture reaches from its middle, in shares of the width. */
export type Halves = readonly [aside: number, up: number];

export function halvesOf({ across, down }: Window): Halves {
  const short = 2 * Math.min(across, down);
  return [across / short, down / short];
}

/** A place in shares of the width. */
export function inShares(place: Vector, width: number): Spot {
  return plain(times(1 / width, place));
}

/** How far from the middle of a picture a place is seen. How deep it lies counts for nothing. */
export function fromMiddle([right, up]: Vector): number {
  return Math.hypot(right, up);
}

/** Whether a picture shows any part of a disc. */
export function isInPicture([right, up]: Spot, radius: number, [aside, above]: Halves): boolean {
  const [beside, over] = [Math.max(0, Math.abs(right) - aside), Math.max(0, Math.abs(up) - above)];
  return Math.hypot(beside, over) <= radius;
}
