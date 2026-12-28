import {
  type Axes,
  axesIn,
  into,
  type OwnAxes,
  outOf,
  turnedOnZ,
  UPRIGHT,
  type Vector,
} from '../../contract/axes.ts';
import { reachAt } from '../../contract/growth.ts';
import type { Outside } from '../../contract/outside.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { degreesRound, radiiOf, radiusAt } from '../../contract/turns.ts';
import { dateOfTurn, goneRoundOn, type Rounds } from './rounds.ts';
import type { Way } from './tree.ts';
import { lengthOf, minus, NO_WAY, times } from './vectors.ts';
import { sizeOf } from './widths.ts';

/** What never changes about how a thing in space lies in its parent. */
export interface Fixed extends OwnAxes {
  /** Where it keeps still, the way to it from the middle of its parent. */
  readonly point?: Vector;
  /** Where its place is a share, the way to it for each metre that its parent reaches, and that parent. */
  readonly share?: { readonly way: Vector; readonly of: Outside };
  /** How far it ever lies from the middle of its parent. What follows from the width of a view goes by this. */
  readonly distance: number;
}

/** It is worked out once for each record, and lives as long as that does. */
const FIXED = new WeakMap<Outside, Fixed>();

/** How a thing lies in space, from its parent and how that does. The root of the tree has none. */
export function fixedIn(around: Fixed | undefined, thing: Outside, parent: Outside | undefined): Fixed {
  const known = FIXED.get(thing);
  if (known) return known;
  const fixed = { ...axesIn(around, thing), ...placedIn(around?.axes ?? UPRIGHT, thing.place, parent) };
  FIXED.set(thing, fixed);
  return fixed;
}

function placedIn(
  axes: Axes,
  place: Outside['place'],
  parent: Outside | undefined,
): Omit<Fixed, keyof OwnAxes> {
  if (place && 'point' in place) return { point: outOf(axes, place.point), distance: lengthOf(place.point) };
  if (place && 'share' in place && parent) {
    const share = { way: outOf(axes, place.share), of: parent };
    return { share, distance: lengthOf(place.share) * sizeOf(parent) };
  }
  return { distance: place && 'orbit' in place ? radiiOf(place.orbit).most : 0 };
}

/** The last size that was worked out for each record. All that lies at shares of one thing asks for the same one. */
const SIZES = new WeakMap<Outside, { readonly date: ExactDate; readonly size: number }>();

/** How large a thing is at a date on which it is no ball, or 0 where nothing says. */
export function sizeAt(thing: Outside, date: ExactDate): number {
  const { life, growth } = thing;
  if (!growth) return sizeOf(thing);
  const last = SIZES.get(thing);
  if (last?.date === date) return last.size;
  const size = reachAt(growth, life.start.date, date);
  SIZES.set(thing, { date, size });
  return size;
}

/** How everything on a way lies in space. What lies on the ground has the axes of the body under it. */
export function fixedAlong(way: Way): readonly Fixed[] {
  const all: Fixed[] = [];
  for (const [at, thing] of way.entries()) all.push(fixedIn(all.at(-1), thing, way[at - 1]));
  return all;
}

/**
 * How far a thing lies out in space at a date. On an orbit that is its radius, wherever on it the thing is. So nothing goes
 * by where on its round something has come to.
 */
export function farAt({ place }: Outside, { distance }: Fixed, date: ExactDate): number {
  return place && 'orbit' in place ? radiusAt(place.orbit, date) : distance;
}

/** The way to a thing in space, from the middle of its parent. */
export function fromParent(thing: Outside, fixed: Fixed, rounds: Rounds): Vector {
  const { point, share } = fixed;
  if (share) return times(sizeAt(share.of, rounds.date), share.way);
  return point ?? onCircle(thing, fixed, rounds)[0];
}

/**
 * Where a thing is on the circle that it goes round on: the way to it from the middle, and as far again the way that it
 * goes. For one that keeps still there is no way.
 */
export function onCircle(
  { id, place }: Outside,
  { circle, axes }: Fixed,
  rounds: Rounds,
): readonly [out: Vector, along: Vector] {
  if (!circle || !place || !('orbit' in place)) return [NO_WAY, NO_WAY];
  const [out, along] = turnedOnZ(circle, goneRoundOn(circle, axes[2], id, place.orbit, rounds));
  const radius = radiusAt(place.orbit, rounds.date);
  return [times(radius, out), times(radius, along)];
}

/** The axes of the ground of a body: those that keep still, turned eastward. */
export function groundAxes({ id, frame: { turn } }: Outside, { axes }: Fixed, rounds: Rounds): Axes {
  return turn ? turnedOnZ(axes, degreesRound(turn, dateOfTurn(rounds, id, turn))) : axes;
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
  rounds: Rounds,
): readonly Vector[] {
  const places: Vector[] = [];
  let place = first;
  for (let at = depth; at >= 0; at -= 1) {
    places[at] = place;
    const [thing, lies] = [way[at], fixed[at]];
    if (thing && lies) place = minus(place, into(eye, fromParent(thing, lies, rounds)));
  }
  return places;
}
