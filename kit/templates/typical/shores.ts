import { seedIn } from '../../../contract/seeds.ts';
import type { Shore, Strip, TypicalGround } from '../../../contract/typical.ts';
import { markOf, type NumberAt, patchesOf } from './rough.ts';

/*
 * What lies along the line between land and water: strips such as a beach, the wet sand before it, and the foam of the waves.
 *
 * One noise for all shores of a globe says how bare a shore is at a place. So where two kinds of ground meet beside the water
 * their beach runs on, and wherever a strip with a small share lies, one with a larger share lies too.
 */

/** A shore changes from one that has a strip to one that has none about so often, in metres along it. */
const BAYS = 900;
/** The seed of that noise lies apart from all others. */
const SHORES = 200_000;

/** Toward its end a strip gets narrower for so long, in standard deviations of the noise. */
const ENDS_OVER = 0.5;
/** By so much of its width it is narrower where the shore is barer by one of those, and wider where it is less bare. */
const SWELLS = 0.25;
/** No shore counts as more or less bare than this. */
const BAREST = 2;

/** No strip is ever more than so many times as wide as in the mean. */
export const WIDEST_STRIP = 1 + SWELLS * BAREST;

/** How bare the shores are at every place, for whoever looks at places that lie so far apart, in metres. */
export function barenessOf({ seed }: Pick<TypicalGround, 'seed'>, apart: number): NumberAt {
  return patchesOf(seedIn(seed, SHORES), BAYS, apart) ?? (() => 0);
}

/** How far a strip reaches from the water, in metres, where the shore is so bare. It is less than 0 where there is none. */
export function reachOf({ share, wide }: Pick<Strip, 'share' | 'wide'>, bare: number): number {
  const ends = share >= 1 ? 1 : Math.min(1, (markOf(share) - bare) / ENDS_OVER);
  return wide * ends * (1 - SWELLS * Math.min(BAREST, Math.max(-BAREST, bare)));
}

/** What lies along the shores of a kind of ground, if anything does. */
export function shoreOf(
  { shores }: Pick<TypicalGround, 'shores'>,
  { shore }: { readonly shore?: string },
): Shore | undefined {
  return shore === undefined ? undefined : shores.find(({ name }) => name === shore);
}
