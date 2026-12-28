import { dot } from '../../contract/directions.ts';
import { type Outline, timesRound } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import { type Edge, edgesOf, halfway, minus, type Ring, ringOf, sineSquared, unit } from './ring.ts';
import { FURTHEST } from './square.ts';

/*
 * How the outlines of a layer that grows go from one key to the next.
 *
 * Each corner goes straight to its place in the next key, at one speed. A blend of the distances at both keys is not
 * the same: it rounds the corners, and far from both outlines it knows nothing. So the cook puts keys of its own in
 * between, worked out from the exact corners. It takes the fewest that keep every blend true.
 */

/** The whole way from one key to the next, in the smallest steps that are told apart. */
export const WHOLE_WAY = 2 ** 20;

/** Some outlines, and those that they are on their way to, if any, with how far they have gone of the whole way. */
export interface OnTheWay {
  readonly from: readonly Outline[];
  readonly to?: readonly Outline[];
  readonly gone: number;
  /**
   * The lines at which they end, where they run into one another. Each goes from one place to the next, and no edge of
   * the outlines counts beside them. Without these, every edge of every outline does.
   */
  readonly borders?: readonly Outline[];
}

export function ringsOnTheWay({ from, to, gone }: OnTheWay): readonly Ring[] {
  const rings = from.map(ringOf);
  return to ? between(rings, to.map(ringOf), gone) : rings;
}

function between(from: readonly Ring[], to: readonly Ring[], gone: number): readonly Ring[] {
  return from.map((ring, at) => {
    const next = to[at] as Ring;
    return ring.map((corner, place) => onTheWay(corner, next[place] as Direction, gone));
  });
}

/** A place on the shortest way between two others. Each halving finds the exact middle, so no angle is ever needed. */
function onTheWay(from: Direction, to: Direction, gone: number): Direction {
  if (gone === 0) return from;
  if (gone === WHOLE_WAY) return to;
  let [before, after] = [from, to];
  for (let half = WHOLE_WAY / 2; half >= 1; half /= 2) {
    const middle = halfway(before, after);
    if (gone & half) before = middle;
    else after = middle;
  }
  return before;
}

/** The way after so many of some equal steps. */
export function stepsGone(step: number, steps: number): number {
  return Math.round((step * WHOLE_WAY) / steps);
}

/** How far the outline that a blend shows may stray from the true one, in pixels. */
export const MOST_STRAY = 0.5;

/** The shares of a blend at which it is held against the truth. Corners stray most halfway, and long ways near an end. */
const SHARES = [0.125, 0.25, 0.5, 0.75, 0.875];

/** The fewest equal steps from one key to the next with which every blend between two of them is true. */
export function stepsBetween(from: readonly Outline[], to: readonly Outline[], pixel: number): number {
  const [first, last] = [from.map(ringOf), to.map(ringOf)];
  const areTrue = (steps: number) => {
    return Array.from({ length: steps }, (_, step) => step).every((step) => {
      return isTrueBlend(first, last, step, steps, pixel);
    });
  };
  // With steps of less than a pixel nothing can stray further than half of one, so this comes to an end.
  let [tooFew, enough] = [0, 1];
  while (!areTrue(enough)) [tooFew, enough] = [enough, enough * 2];
  while (enough - tooFew > 1) {
    const middle = Math.floor((tooFew + enough) / 2);
    if (areTrue(middle)) enough = middle;
    else tooFew = middle;
  }
  return enough;
}

/** Whether a blend over one step is on the right side of the outline, as near to it as it may stray. */
function isTrueBlend(
  from: readonly Ring[],
  to: readonly Ring[],
  step: number,
  steps: number,
  pixel: number,
): boolean {
  const at = (gone: number) => layOf(between(from, to, stepsGone(gone, steps)));
  const [before, after] = [at(step), at(step + 1)];
  return SHARES.every((share) => {
    const truth = at(step + share);
    return truth.edges.every((edge) => {
      return placesBeside(edge, pixel).every((place) => {
        const distance = distanceTo(truth, place, pixel);
        // Another part of the outline may come nearer than that, and there the place says nothing.
        if (Math.abs(distance) < 0.99 * MOST_STRAY) return true;
        const blend =
          (1 - share) * distanceTo(before, place, pixel) + share * distanceTo(after, place, pixel);
        return blend > 0 === distance > 0;
      });
    });
  });
}

/** Places along both sides of an edge, as far from it as a blend may stray. They stand closer together near its ends. */
function placesBeside({ from, to, aside }: Edge, pixel: number): Direction[] {
  const along = [halfway(from, to)];
  for (const corner of [from, to]) {
    let place = along[0] as Direction;
    while (dot(minus(place, corner), minus(place, corner)) > pixel * pixel) {
      place = halfway(corner, place);
      along.push(place);
    }
  }
  return along.flatMap((place) => [
    beside(place, aside, MOST_STRAY * pixel),
    beside(place, aside, -MOST_STRAY * pixel),
  ]);
}

function beside(place: Direction, aside: Direction, far: number): Direction {
  return unit([place[0] + far * aside[0], place[1] + far * aside[1], place[2] + far * aside[2]]);
}

interface Lay {
  readonly rings: readonly Ring[];
  readonly edges: readonly Edge[];
}

function layOf(rings: readonly Ring[]): Lay {
  return { rings, edges: rings.flatMap(edgesOf) };
}

/** The distance that a grid would hold for a place, before it is made a number. */
function distanceTo({ rings, edges }: Lay, place: Direction, pixel: number): number {
  const nearest = edges.reduce(
    (least, edge) => Math.min(least, sineSquared(place, edge)),
    Number.POSITIVE_INFINITY,
  );
  const distance = Math.min(FURTHEST, Math.sqrt(nearest) / pixel);
  return rings.some((ring) => timesRound(ring, place) !== 0) ? distance : -distance;
}
