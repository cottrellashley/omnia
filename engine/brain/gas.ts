import type { CloudOutside } from '../../contract/outside.ts';
import type { GasSeen } from '../plan/plan.ts';
import type { Extent } from './perspective.ts';
import { softly } from './widths.ts';

/*
 * How much a picture shows of the gas between the galaxies of a web.
 *
 * A web shows its threads only where a picture holds some of its empty places, and not too many: seen from far off, they
 * would lie so close behind each other that nothing but a haze is left, and from close by, one empty place fills all of the
 * picture. So webs of several sizes hand over to each other on the way in.
 */

/** Of a web none shows where so many of its empty places lie across a picture, and all of it where no more than that do. */
const COMES = { none: 26, all: 13 } as const;

/** It goes out as one empty place comes to fill the picture. */
const GOES = { all: 2.2, none: 0.8 } as const;

/** So deep a picture looks into the gas of a web, in empty places. */
const DEEP = 1.1;

/** What a picture shows of the gas of one web, where the thing round which it lies has `grown` to a share of its last size. */
export function gasSeen(
  { spread }: Pick<CloudOutside, 'spread'>,
  grown: number,
  { width, perspective }: Extent,
): GasSeen | undefined {
  if (!('web' in spread)) return undefined;
  const one = (spread.web.voids * grown) / width;
  const glows = passed(1 / one, COMES.none, COMES.all) * passed(1 / one, GOES.none, GOES.all);
  return { focus: { away: 1 / perspective, deep: DEEP * one }, glows };
}

/** How far a number has come from the first of two others to the second, by equal factors, begun and ended without a jerk. */
function passed(at: number, first: number, second: number): number {
  return softly(Math.min(1, Math.max(0, Math.log(at / first) / Math.log(second / first))));
}
