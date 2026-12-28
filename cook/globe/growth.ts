import { cross, dot } from '../../contract/directions.ts';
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
  const isTrue = (step: number, steps: number) => {
    const at = (gone: number) => layOf(between(first, last, stepsGone(gone, steps)), pixel);
    const [before, after] = [at(step), at(step + 1)];
    return SHARES.every((share) => isTrueBlend({ before, after, truth: at(step + share), share }, pixel));
  };
  // Where a blend was wrong it is likely to be wrong with one step more, so that is where to look first. What was true up
  // to there is likely to be true again, so it comes last.
  let wrong = 0;
  const areTrue = (steps: number) => {
    const first = Math.floor(wrong * steps);
    for (let count = 0; count < steps; count += 1) {
      const step = (first + count) % steps;
      if (isTrue(step, steps)) continue;
      wrong = (step + 0.5) / steps;
      return false;
    }
    return true;
  };
  let steps = 1;
  // With steps of less than a pixel nothing can stray further than half of one, so this comes to an end.
  while (!areTrue(steps)) steps += 1;
  return steps;
}

/** The outlines at two keys, and what a share of the way from the one to the other they truly are. */
interface Blend {
  readonly before: Lay;
  readonly after: Lay;
  readonly truth: Lay;
  readonly share: number;
}

/** Whether a blend is on the right side of the outline, as near to it as it may stray. */
function isTrueBlend({ before, after, truth, share }: Blend, pixel: number): boolean {
  return truth.every(({ edges }) =>
    edges.every((edge) => {
      return placesBeside(edge, pixel).every((place) => {
        const distance = distanceTo(truth, place, pixel);
        // Another part of the outline may come nearer than that, and there the place says nothing.
        if (Math.abs(distance) < 0.99 * MOST_STRAY) return true;
        const blend =
          (1 - share) * distanceTo(before, place, pixel) + share * distanceTo(after, place, pixel);
        return blend > 0 === distance > 0;
      });
    }),
  );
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

/** Some rings, each with what tells quickly that a place is too far from it for its distance to count. */
type Lay = readonly RingInLay[];

interface RingInLay {
  readonly corners: Ring;
  readonly edges: readonly Edge[];
  /** For each edge its middle, and the square of how far a place may lie from there and still be near the edge. */
  readonly near: Float64Array;
  /** The same for each run of `A_RUN` edges after one another. */
  readonly nearRuns: Float64Array;
  /** The same for the whole ring. */
  readonly middle: Direction;
  readonly nearAll: number;
  /** Where the ring keeps within a circle that is less than half of the globe. */
  readonly within?: Within;
}

interface Within {
  /** The square of how far from the middle anything lies that the ring goes round. */
  readonly far: number;
  /** A place that it does not go round, a quarter of the way round the globe from its middle. */
  readonly outside: Direction;
  /** The corners once more, one number after another. */
  readonly flat: Float64Array;
  /** For each run of `A_RUN` corners after one another a place in their midst, and how far the furthest is from it. */
  readonly runs: Float64Array;
}

/** How many numbers `near` holds for an edge, and `nearRuns` and `runs` for a run. */
const FOR_EACH = 4;

/** So many edges or corners are looked at as one first. An outline of a coast has some hundred, and most are far away. */
const A_RUN = 8;

function layOf(rings: readonly Ring[], pixel: number): Lay {
  // A little more than the straight line across the furthest angle that a grid still tells.
  const furthest = 1.001 * Math.sqrt(2 * (1 - Math.sqrt(1 - Math.min(1, (FURTHEST * pixel) ** 2))));
  return rings.map((corners): RingInLay => {
    const edges = edgesOf(corners);
    const middles = edges.map(({ from, to }) => halfway(from, to));
    const halves = edges.map(({ from }, at) => lineBetween(middles[at] as Direction, from));
    const near = new Float64Array(edges.length * FOR_EACH);
    middles.forEach((middle, at) => {
      near.set([...middle, ((halves[at] as number) + furthest) ** 2], at * FOR_EACH);
    });
    const nearRuns = runsOf(middles, halves);
    for (let at = 3; at < nearRuns.length; at += FOR_EACH) {
      nearRuns[at] = ((nearRuns[at] as number) + furthest) ** 2;
    }
    const middle = middleOf(corners);
    const most = 1.001 * Math.max(...corners.map((corner) => lineBetween(middle, corner)));
    // An edge can leave a circle that is half of the globe or more, though both of its corners lie in it.
    if (most * most >= 2)
      return { corners, edges, near, nearRuns, middle, nearAll: Number.POSITIVE_INFINITY };
    const within = {
      far: most * most,
      outside: aQuarterFrom(middle),
      flat: Float64Array.from(corners.flat()),
      runs: runsOf(corners),
    };
    return { corners, edges, near, nearRuns, middle, nearAll: (most + furthest) ** 2, within };
  });
}

/**
 * For each run of places a place in their midst, and how far from it the furthest of them is, or the furthest end of what
 * reaches so far round each. A little more than that, so that no rounding leaves one out.
 */
function runsOf(places: readonly Direction[], reaches?: readonly number[]): Float64Array {
  const runs = new Float64Array(Math.ceil(places.length / A_RUN) * FOR_EACH);
  for (let first = 0; first < places.length; first += A_RUN) {
    const run = places.slice(first, first + A_RUN);
    const middle = middleOf(run);
    const far = run.map((place, at) => lineBetween(middle, place) + (reaches?.[first + at] ?? 0));
    runs.set([...middle, 1.001 * Math.max(...far) + 1e-9], (first / A_RUN) * FOR_EACH);
  }
  return runs;
}

/** Some place in the midst of a ring. Any would do, and a better one leaves out more. */
function middleOf(corners: Ring): Direction {
  const sum = corners.reduce<Direction>((sum, [x, y, z]) => [sum[0] + x, sum[1] + y, sum[2] + z], [0, 0, 0]);
  return dot(sum, sum) > 1e-6 ? unit(sum) : (corners[0] as Direction);
}

function aQuarterFrom([x, y, z]: Direction): Direction {
  return Math.abs(z) < 0.8 ? unit([y, -x, 0]) : unit([0, z, -y]);
}

function lineBetween(a: Direction, b: Direction): number {
  const way = minus(a, b);
  return Math.sqrt(dot(way, way));
}

/** The distance that a grid would hold for a place, before it is made a number. */
function distanceTo(lay: Lay, place: Direction, pixel: number): number {
  const [x, y, z] = place;
  let nearest = Number.POSITIVE_INFINITY;
  let isIn = false;
  for (const { corners, edges, near, nearRuns, middle, nearAll, within } of lay) {
    const far = squareOfLine(x - middle[0], y - middle[1], z - middle[2]);
    if (far > nearAll) continue;
    for (let run = 0; run * A_RUN < edges.length; run += 1) {
      if (isFar(nearRuns, run, x, y, z)) continue;
      const end = Math.min((run + 1) * A_RUN, edges.length);
      for (let at = run * A_RUN; at < end; at += 1) {
        if (isFar(near, at, x, y, z)) continue;
        const sine = sineSquared(place, edges[at] as Edge);
        if (sine < nearest) nearest = sine;
      }
    }
    if (isIn) continue;
    if (!within) isIn = timesRound(corners, place) !== 0;
    else if (far <= within.far) isIn = goesRound(within, place);
  }
  const distance = Math.min(FURTHEST, Math.sqrt(nearest) / pixel);
  return isIn ? distance : -distance;
}

/** Whether a place is too far from an edge, or from a whole run of them, for its distance to count. */
function isFar(near: Float64Array, at: number, x: number, y: number, z: number): boolean {
  const of = at * FOR_EACH;
  const toX = x - (near[of] as number);
  const toY = y - (near[of + 1] as number);
  const toZ = z - (near[of + 2] as number);
  return toX * toX + toY * toY + toZ * toZ > (near[of + 3] as number);
}

function squareOfLine(x: number, y: number, z: number): number {
  return x * x + y * y + z * z;
}

/**
 * Whether a ring goes round a place, as `timesRound` tells it, in a fifth of the time. It goes from the place to one
 * outside, and counts the edges on that way: those from right to left, less those from left to right.
 */
function goesRound({ outside, flat, runs }: Within, place: Direction): boolean {
  const aside = cross(place, outside);
  const [x, y, z] = aside;
  const sideOf = (at: number) => {
    return x * (flat[at] as number) + y * (flat[at + 1] as number) + z * (flat[at + 2] as number);
  };
  let times = 0;
  let before = flat.length - 3;
  let from = sideOf(before);
  for (let at = 0; at < flat.length; at += 3) {
    if (at % (3 * A_RUN) === 0) {
      // Where a whole run lies on the side of the corner before it, no edge up to its last corner is on the way.
      const of = (at / (3 * A_RUN)) * FOR_EACH;
      const side = x * (runs[of] as number) + y * (runs[of + 1] as number) + z * (runs[of + 2] as number);
      if (Math.abs(side) > (runs[of + 3] as number) && side >= 0 === from >= 0) {
        before = Math.min(at + 3 * A_RUN, flat.length) - 3;
        at = before;
        from = sideOf(before);
        continue;
      }
    }
    const to = sideOf(at);
    if (from >= 0 !== to >= 0) {
      const between = (axis: number) => {
        return (flat[before + axis] as number) * Math.abs(to) + (flat[at + axis] as number) * Math.abs(from);
      };
      const crossing: Direction = [between(0), between(1), between(2)];
      // The way ends at both places, and goes no further round the globe.
      if (dot(cross(aside, place), crossing) > 0 && dot(cross(outside, aside), crossing) > 0) {
        times += to >= 0 ? 1 : -1;
      }
    }
    before = at;
    from = to;
  }
  return times !== 0;
}
