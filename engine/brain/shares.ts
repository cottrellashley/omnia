import type { Window } from '../../contract/view.ts';
import { LINE, LINE_ENDS, SIGN, type Spot } from '../plan/plan.ts';
import { drawnAt } from './perspective.ts';
import { plain, times, type Vector } from './vectors.ts';
import { softly } from './widths.ts';

/*
 * A plan tells every length as a share of the width of the picture at its middle. That is what its short side takes in there.
 */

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

/** Whether a picture shows any part of the sign of a mark. That is as large on the screen however far off the mark is. */
export function isSignInPicture(at: Spot, [aside, above]: Halves, perspective: number): boolean {
  const [right, up] = drawnAt({ width: 1, perspective }, at) ?? [Number.POSITIVE_INFINITY, 0];
  return Math.hypot(Math.max(0, Math.abs(right) - aside), Math.max(0, Math.abs(up) - above)) <= SIGN;
}

/**
 * Whether a picture shows any part of a ball. The edges of the picture go on as four planes. In perspective all of them go
 * through the eye, so what the picture takes in is a pyramid, and a ball is seen where that lies within its radius.
 */
export function isInPicture(at: Spot, radius: number, [aside, above]: Halves, perspective: number): boolean {
  // Either side of the picture is like the other, so one of its four quarters is enough.
  const [right, up, wide] = [Math.abs(at[0]), Math.abs(at[1]), 1 - perspective * at[2]];
  const square = perspective * perspective;
  const [bySide, byTop] = [1 + square * aside * aside, 1 + square * above * above];
  const [overSide, overTop] = [(right - aside * wide) / bySide, (up - above * wide) / byTop];
  if (overSide <= 0 && overTop <= 0) return true;
  // How much wider the picture is than at its middle, where a side of the pyramid lies nearest to the ball.
  const atSide = wide + square * aside * overSide;
  if (overSide > 0 && atSide >= 0 && up <= above * atSide) return overSide * Math.sqrt(bySide) <= radius;
  const atTop = wide + square * above * overTop;
  if (overTop > 0 && atTop >= 0 && right <= aside * atTop) return overTop * Math.sqrt(byTop) <= radius;
  // Else the nearest place is on the edge between the two, or it is the eye itself.
  const slant = aside * aside + above * above;
  const [across, atEdge] = [aside * right + above * up, 1 + square * slant];
  const atCorner = (wide + square * across) / atEdge;
  if (atCorner <= 0) return Math.hypot(right, up, wide / perspective) <= radius;
  const deeper = (perspective * (wide * slant - across)) / atEdge;
  return Math.hypot(right - aside * atCorner, up - above * atCorner, deeper) <= radius;
}

/**
 * How much of its light a thing has in what the eye gets used to: all of it where the picture shows any part of the thing,
 * and less the further that lies beside the picture. So a galaxy that the eye passes on its way does not hide all others.
 */
export function countsFrom(at: Spot, radius: number, [aside, above]: Halves, perspective: number): number {
  const [across, before] = [Math.hypot(at[0], at[1]), 1 / perspective - at[2]];
  const away = Math.hypot(across, before);
  if (away <= radius || across === 0) return 1;
  // So far from its middle the picture ends on the side where the thing lies.
  const edge = Math.min((aside * across) / Math.abs(at[0]), (above * across) / Math.abs(at[1]));
  const beside = Math.atan2(across, before) - Math.asin(radius / away) - Math.atan(edge * perspective);
  return 1 - softly(Math.min(1, Math.max(0, beside / BESIDE)));
}

/** What lies so far beside a picture counts for nothing in it, as an angle. */
const BESIDE = Math.PI / 7;

/** Whether a picture shows any part of the line in the box round an orbit. In perspective the four planes go through the eye. */
export function isOrbitInPicture(
  at: Spot,
  out: Spot,
  along: Spot,
  halves: Halves,
  perspective: number,
): boolean {
  const isInside = ([0, 1] as const).every((axis) => {
    const reach = halves[axis] + LINE;
    // How far the orbit reaches beyond a plane, from its middle and from its two ways: the least that any place on it does.
    return [1, -1].every((side) => {
      const beyond = (way: Spot) => side * way[axis] + reach * perspective * way[2];
      return beyond(at) - beyond(out) - Math.hypot(beyond(out), beyond(along)) <= reach;
    });
  });
  // The place on it that lies furthest off is where the picture is widest.
  const widest = 1 - perspective * (at[2] - out[2] - Math.hypot(out[2], along[2]));
  return isInside && widest >= LINE_ENDS;
}
