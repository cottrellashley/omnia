import type { Window } from '../../contract/view.ts';
import { LINE_ENDS, SIGN, type Spot } from '../plan/plan.ts';
import { drawnAt } from './perspective.ts';
import { plain, times, type Vector } from './vectors.ts';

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

/** Whether a picture shows any part of the box round a circle. In perspective the four planes go through the eye. */
export function isCircleInPicture(
  at: Spot,
  out: Spot,
  along: Spot,
  halves: Halves,
  perspective: number,
): boolean {
  // How far the circle reaches beyond a plane, from its middle and from its two ways: the least that any place on it does.
  const least = (axis: 0 | 1, side: 1 | -1) => {
    const beyond = (way: Spot) => side * way[axis] + halves[axis] * perspective * way[2];
    return beyond(at) - beyond(out) - Math.hypot(beyond(out), beyond(along));
  };
  const isInside = ([0, 1] as const).every((axis) => {
    return least(axis, 1) <= halves[axis] && least(axis, -1) <= halves[axis];
  });
  // The place on it that lies furthest off is where the picture is widest.
  const widest = 1 - perspective * (at[2] - out[2] - Math.hypot(out[2], along[2]));
  return isInside && widest >= LINE_ENDS;
}
