import { sineAndCosine } from '../../contract/angles.ts';
import { directionOf, dot } from '../../contract/directions.ts';
import type { Circle } from '../../contract/outside.ts';
import type { Pair } from '../../contract/places.ts';
import type { Outline } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import { unit } from './ring.ts';

/**
 * A circle round some outlines, and round everything on its way from one of them to another.
 *
 * A circle that reaches less than a quarter of the way round the globe, and that holds two places, holds the shortest way
 * between them. So once every corner is in it, each edge is too, and so is each corner that grows toward its next place.
 * More than half of the globe is outside of it, so the inside of an outline, which is the smaller side, is in it as well.
 * Where the corners reach further, nothing of this holds, and there is no circle.
 */
export function circleRound(outlines: readonly Outline[]): Circle | undefined {
  const corners = outlines.flatMap((outline) => outline.map(directionOf));
  const middle = placeOf(unit(middleOf(corners)));
  const from = directionOf(middle);
  const degrees = hundredthsTo(dot(from, furthestFrom(from, corners))) / 100;
  return degrees < 90 ? { middle, degrees } : undefined;
}

/** After so many steps half of 12,000 circles were within half a percent of the smallest, and none was 6% wider. */
const STEPS = 100;

/** Goes toward whichever corner lies furthest, by ever shorter steps (Badoiu and Clarkson, 2003). */
function middleOf(corners: readonly Direction[]): Direction {
  let middle = corners[0] as Direction;
  for (let step = 2; step <= STEPS; step += 1) {
    const [x, y, z] = furthestFrom(middle, corners);
    middle = [
      middle[0] + (x - middle[0]) / step,
      middle[1] + (y - middle[1]) / step,
      middle[2] + (z - middle[2]) / step,
    ];
  }
  return middle;
}

function furthestFrom(from: Direction, corners: readonly Direction[]): Direction {
  let [furthest, least] = [corners[0] as Direction, Number.POSITIVE_INFINITY];
  for (const corner of corners) {
    const nearness = dot(from, corner);
    if (nearness < least) [furthest, least] = [corner, nearness];
  }
  return furthest;
}

/** The place in a direction, to a hundredth of a degree. */
function placeOf([x, y, z]: Direction): Pair {
  const round = hundredthsTo(x / Math.sqrt(x * x + y * y));
  // The two ends of the longitudes are one and the same, and it is written as -180.
  const longitude = y < 0 || round === HALF_ROUND ? 0 - round : round;
  return [longitude / 100, (HALF_ROUND / 2 - hundredthsTo(z)) / 100];
}

/** In hundredths of a degree. */
const HALF_ROUND = 18_000;

/** The angle that has a cosine, in hundredths of a degree and rounded up. It is found by halving, with no arc cosine. */
function hundredthsTo(cosine: number): number {
  let [less, enough] = [-1, HALF_ROUND];
  while (enough - less > 1) {
    const middle = Math.floor((less + enough) / 2);
    if (sineAndCosine(middle / 100)[1] <= cosine) enough = middle;
    else less = middle;
  }
  return enough;
}
