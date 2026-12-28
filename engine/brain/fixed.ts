import type { Outside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Way } from './tree.ts';
import { degreesRound } from './turns.ts';
import {
  type Axes,
  into,
  leaned,
  lengthOf,
  minus,
  NO_WAY,
  outOf,
  times,
  turnedOnZ,
  UPRIGHT,
  type Vector,
} from './vectors.ts';

/** What never changes about how a thing in space lies in its parent. */
export interface Fixed {
  /** Its axes that keep still against the stars, along those of the root of the tree. */
  readonly axes: Axes;
  /** Where it keeps still, the way to it from the middle of its parent. */
  readonly point?: Vector;
  /** Where it goes round, the axes of its circle. It starts toward x and goes on toward y. */
  readonly circle?: Axes;
  /** How far it lies from the middle of its parent. */
  readonly distance: number;
}

/** It is worked out once for each record, and lives as long as that does. */
const FIXED = new WeakMap<Outside, Fixed>();

/** How a thing lies in space, from how its parent does. The root of the tree has none. */
export function fixedIn(parent: Fixed | undefined, thing: Outside): Fixed {
  const known = FIXED.get(thing);
  if (known) return known;
  const { place, frame } = thing;
  const axes = parent?.axes ?? UPRIGHT;
  const fixed = { axes: leaned(axes, frame.lean), ...placedIn(axes, place) };
  FIXED.set(thing, fixed);
  return fixed;
}

function placedIn(axes: Axes, place: Outside['place']): Omit<Fixed, 'axes'> {
  if (place && 'point' in place) return { point: outOf(axes, place.point), distance: lengthOf(place.point) };
  if (place && 'orbit' in place) {
    const { radius, lean } = place.orbit;
    return { circle: leaned(axes, lean), distance: radius };
  }
  return { distance: 0 };
}

/** How everything on a way lies in space. What lies on the ground has the axes of the body under it. */
export function fixedAlong(way: Way): readonly Fixed[] {
  const all: Fixed[] = [];
  for (const thing of way) all.push(fixedIn(all.at(-1), thing));
  return all;
}

/** The way to a thing in space at a date, from the middle of its parent. */
export function fromParent(thing: Outside, fixed: Fixed, date: ExactDate): Vector {
  return fixed.point ?? onCircle(thing, fixed, date)[0];
}

/**
 * Where a thing is on the circle that it goes round on: the way to it from the middle, and as far again the way that it
 * goes. For one that keeps still there is no way.
 */
export function onCircle(
  { place }: Outside,
  { circle, distance }: Fixed,
  date: ExactDate,
): readonly [out: Vector, along: Vector] {
  if (!circle || !place || !('orbit' in place)) return [NO_WAY, NO_WAY];
  const [out, along] = turnedOnZ(circle, degreesRound(place.orbit, date));
  return [times(distance, out), times(distance, along)];
}

/** The axes of the ground of a body at a date: those that keep still, turned eastward. */
export function groundAxes({ frame }: Outside, { axes }: Fixed, date: ExactDate): Axes {
  return frame.turn ? turnedOnZ(axes, degreesRound(frame.turn, date)) : axes;
}

/**
 * The ways to everything on a way from a depth on up to the root, along the axes of an eye. The first of them is given,
 * and the others are counted from it, so what lies near the middle of the picture keeps its place exactly.
 */
export function backUp(
  way: Way,
  fixed: readonly Fixed[],
  depth: number,
  first: Vector,
  eye: Axes,
  date: ExactDate,
): readonly Vector[] {
  const places: Vector[] = [];
  let place = first;
  for (let at = depth; at >= 0; at -= 1) {
    places[at] = place;
    const [thing, lies] = [way[at], fixed[at]];
    if (thing && lies) place = minus(place, into(eye, fromParent(thing, lies, date)));
  }
  return places;
}
