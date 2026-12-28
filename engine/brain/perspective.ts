import { dot } from '../../contract/directions.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { lengthOf, minus, times, type Vector } from './vectors.ts';
import { goneFrom, highOver, softly } from './widths.ts';

/*
 * What perspective makes of a picture, by decision note D-0090: how wide it is at a thing, where a place is drawn, and what
 * stands in the way of the eye.
 *
 * Every place is told as the eye sees it, counted from the middle of the picture: to the right, up and toward the eye. The
 * eye stands on the line of sight, as many widths before the middle as the perspective goes into 1. With none it stands
 * nowhere, and the picture is flat. All that is here holds for a flat picture as well, and gives the same as it nears one.
 */

/** How a picture is seen. */
export interface Extent {
  /** What its short side takes in at the place in its middle. */
  readonly width: number;
  /** How many widths more it takes in for each width that one goes further off. */
  readonly perspective: number;
}

/** So often at most is the width at a ball worked out from how high the middle of a view lies over it, and that from it. */
const ROUNDS = 20;

/**
 * How wide a view is that looks straight at a thing, with the eye as far away from it as it is now. At a ball and at what
 * lies on one, that is the width at the side that faces the eye. Where the eye is inside the ball, it is 0 or less. In a
 * flat picture it is the same at everything.
 */
export function widthAt({ width, perspective }: Extent, [right, up, toward]: Vector, radius: number): number {
  if (perspective === 0) return width;
  const far = lengthOf([perspective * right, perspective * up, width - perspective * toward]);
  // From far off the view looks at the middle of the ball, and from close by at its surface. In between, the width says how
  // high over the middle that is, and this in turn says how wide the view is.
  let at = far - perspective * highOver(radius, far);
  for (let round = 0; round < ROUNDS; round += 1) {
    const next = far - perspective * highOver(radius, at);
    if (next === at) break;
    at = next;
  }
  return at;
}

/**
 * Where a place is drawn: so far to the right of the middle of the picture, and so far up, in widths of it. What lies
 * further off is drawn closer to the middle. What lies beside the eye or behind it is drawn nowhere.
 */
export function drawnAt(
  { width, perspective }: Extent,
  [right, up, toward]: Vector,
): readonly [right: number, up: number] | undefined {
  const less = width - perspective * toward;
  return less > 0 ? [right / less, up / less] : undefined;
}

/**
 * How deep a ball lies where it is drawn at some place of the picture: how much nearer to the eye than the middle of that.
 * The place is given in widths, as `drawnAt` gives it. There is nothing where the ball is not drawn there.
 */
export function depthAt(
  extent: Extent,
  place: readonly [right: number, up: number],
  middle: Vector,
  radius: number,
): number | undefined {
  const [front] = throughBall(extent, place, middle, radius) ?? [];
  return front !== undefined && extent.perspective * front < extent.width ? front : undefined;
}

/**
 * The two depths between which the line of sight through some place of the picture lies in a ball, the nearer one first. The
 * eye may stand between them, or before both. There is nothing where the line goes by beside the ball.
 */
export function throughBall(
  { width, perspective }: Extent,
  [right, up]: readonly [right: number, up: number],
  middle: Vector,
  radius: number,
): readonly [front: number, back: number] | undefined {
  // The line of sight through that place. Each metre toward the eye brings it so far to the side.
  const way: Vector = [-perspective * right, -perspective * up, 1];
  const from = minus([width * right, width * up, 0], middle);
  const [square, half, rest] = [dot(way, way), dot(from, way), dot(from, from) - radius * radius];
  const under = half * half - square * rest;
  if (under < 0) return undefined;
  const root = Math.sqrt(under);
  return [(root - half) / square, (-root - half) / square];
}

/** How far from the middle of a picture a place is drawn, in widths. What is drawn nowhere counts as the furthest. */
export function fromMiddle(extent: Extent, place: Vector): number {
  const at = drawnAt(extent, place);
  return at ? Math.hypot(...at) : Number.MAX_VALUE;
}

/** The way from a place to the eye. It is 1 long. In a flat picture it is the same from everywhere. */
export function toEyeFrom({ width, perspective }: Extent, place: Vector): Vector {
  const way = minus([0, 0, width], times(perspective, place));
  return times(1 / lengthOf(way), way);
}

/**
 * What the eye sees of a ball: all of it that lies at least so far along a direction from its middle, in radii. In a flat
 * picture that is the half of it that faces the eye. Where the eye is inside the ball, it is nothing.
 */
export function horizonOf(
  extent: Extent,
  middle: Vector,
  radius: number,
): { readonly along: Vector; readonly least: number } {
  const { width, perspective } = extent;
  const far = lengthOf(minus([0, 0, width], times(perspective, middle)));
  return { along: toEyeFrom(extent, middle), least: (perspective * radius) / far };
}

/** The sine of how high the eye stands over a ground, at a place on it. Behind the horizon it is less than 0. */
export function eyeOverPlace(
  extent: Extent,
  { way, at }: { readonly way: Vector; readonly at: Vector },
): number {
  return dot(way, toEyeFrom(extent, at));
}

const { wholeFromRadii, goneAtRadii, inFullWithinRadii, notFromRadii, beforeRadii } =
  limits.pictures.inTheWay;

/**
 * How far a ball has gone clear because the eye would fly into it, from 0 to 1. Three things come together: the eye is
 * close to it, the way of the eye leads through it, and it lies before the middle of the picture. In a flat picture nothing
 * is in the way of the eye.
 */
export function inTheWay({ width, perspective }: Extent, place: Vector, radius: number): number {
  if (perspective === 0 || place[2] <= 0) return 0;
  const [right, up, toward] = times(1 / radius, place);
  const aside = Math.hypot(right, up);
  const before = width / (perspective * radius) - toward;
  const isClose = softly(goneFrom(wholeFromRadii, goneAtRadii, Math.hypot(aside, before)));
  if (isClose === 0) return 0;
  const isOnTheWay = softly(within((notFromRadii - aside) / (notFromRadii - inFullWithinRadii)));
  return isClose * isOnTheWay * softly(within(toward / beforeRadii));
}

function within(share: number): number {
  return Math.min(1, Math.max(0, share));
}
