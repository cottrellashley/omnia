import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf } from '../../contract/directions.ts';
import { isStable, smallestGround } from '../../contract/fit/ground.ts';
import type { HeadingOutside, Outside } from '../../contract/outside.ts';
import { HEADING_HOLDS, HEADINGS_MEET, type Tilting, tiltingOf } from '../../contract/tilt.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { BallAt } from './balls.ts';
import { carriedBy, onPlate } from './over.ts';
import type { Ground } from './tree.ts';
import {
  type Axes,
  lengthOf,
  minus,
  plus,
  rightOfTop,
  shorterWay,
  times,
  turnedLeft,
  type Vector,
} from './vectors.ts';
import { goneFrom, softly } from './widths.ts';

/*
 * How far the eye leans back over a ground, and which way is up there, by decision note D-0101.
 *
 * Both follow from the place under the eye, the width and the date alone. So every way to a view ends in one picture. While
 * a click has left perspective over in that, the lean counts for less. `stand.ts` says how.
 */

/**
 * How much of the lean is done at a width, from 0 up to 1. While the ground of a body comes or goes, only as much of the
 * lean counts as there is of the ground.
 *
 * A ball that grows to its ground, or shrinks from it, may be smaller for a while than that ever is. Then the eye leans in
 * a view that is narrower by as much. So it never leans in one that has perspective of its own.
 */
export function leaning({ body, ball }: Ground, width: number): number {
  const { from, to } = tiltingIn(body);
  const wide = width * Math.max(1, smallestIn(body) / ball.radius);
  return wide < from ? softly(goneFrom(from, to, wide)) * groundThere(ball) : 0;
}

/**
 * The widths between which the eye leans back over the ground of a body: those of the recipe, or else by that ground where it
 * is smallest.
 */
export function tiltingIn(thing: Outside): Tilting {
  return thing.body?.tilt ?? tiltingOf(smallestIn(thing));
}

/** The radius of the ground of a body, where that is smallest. */
function smallestIn({ body }: Outside): number {
  return smallestGround(body?.phases ?? []);
}

/** How much of the ground of a ball there is, from 0 up to 1, while its surface goes over to a stable one or from it. */
function groundThere({ phase, from = phase, share }: BallAt): number {
  if (isStable(from) === isStable(phase)) return 1;
  return isStable(phase) ? softly(share) : 1 - softly(share);
}

/** An eye that looks straight down, once it has leaned back by so many degrees, away from the way that is up in the picture. */
export function leant(eye: Axes, degrees: number): Axes {
  if (degrees === 0) return eye;
  const [right, up, toEye] = eye;
  const [sine, cosine] = sineAndCosine(degrees);
  return [right, plus(times(cosine, up), times(sine, toEye)), minus(times(cosine, toEye), times(sine, up))];
}

/** The way straight up from the ground under an eye, as that eye sees it once it has leaned back by so many degrees. */
export function straightUp(degrees: number): Vector {
  const [sine, cosine] = sineAndCosine(degrees);
  return [0, sine, cosine];
}

/** Over which ground an eye stands, and when. */
interface Under extends Ground {
  readonly width: number;
  readonly date: ExactDate;
}

/**
 * How far to the left the picture is turned over a place, so that up there is the heading of the ground close by. The eye
 * is given as it looks straight down on that place with north at the top, along the axes of the ground.
 *
 * It comes in with the lean. A heading holds for as long as the picture can show anything on its ground, and between two
 * grounds up goes over from the one to the other. So nothing turns by a jump, and one place always has one way up.
 */
export function toHeading({ width, date, ...ground }: Under, north: Axes): number {
  const { headings = [] } = ground.body;
  const share = headings.length > 0 ? leaning(ground, width) : 0;
  if (share === 0) return 0;
  const { radius } = ground.ball;
  const offs = headings.map((one) => offFrom(one, ground.body, date, north[2], radius, width));
  const nearest = Math.min(...offs);
  const { to, goneAt } = HEADING_HOLDS;
  const holds = softly(goneFrom(goneAt, to, nearest));
  if (holds === 0) return 0;
  let [sum, all] = [0, 0];
  for (const [at, one] of headings.entries()) {
    const counts = 1 - softly(Math.min(1, ((offs[at] as number) - nearest) / HEADINGS_MEET));
    if (counts === 0) continue;
    sum += counts * turnTo(one, ground.body, date, north);
    all += counts;
  }
  return (share * holds * sum) / all;
}

/** How many widths a place lies beyond the edge of a piece of ground, and beyond all that can stick out over that. */
function offFrom(
  { place, plate, across, highest }: HeadingOutside,
  body: Outside,
  date: ExactDate,
  way: Vector,
  radius: number,
  width: number,
): number {
  const carried = carriedBy(plate, body, date);
  const middle = carried ? onPlate(place, carried)[2] : directionOf(place);
  const far = 2 * Math.asin(Math.min(1, lengthOf(minus(middle, way)) / 2)) * radius;
  return Math.max(0, (far - across / 2 - Math.max(0, highest)) / width);
}

/** How far the picture is turned to the left where the way that is up on a piece of ground is at its top. */
function turnTo(
  { place, plate, heading }: HeadingOutside,
  body: Outside,
  date: ExactDate,
  north: Axes,
): number {
  const own = shorterWay(heading);
  const [, up] = turnedLeft(onPlate(place, carriedBy(plate, body, date)), heading);
  // It is told from its own heading. So a heading of half a turn never goes round the other way.
  return own + shorterWay((rightOfTop(north, up) ?? own) - own);
}
