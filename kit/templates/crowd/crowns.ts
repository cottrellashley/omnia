import { longOf, outlinesOf, type Plant, picturesOf } from '../../looks/plants.ts';
import { type CrownOfTree, type MetInCrown, metInClumps } from './leaves.ts';
import { growthOf, metInSpray } from './met-in-spray.ts';

/*
 * Which crown a plant has, and what of it a line of sight meets. The leaves of broad trees and of firs lie in clumps, and
 * `leaves.ts` knows those. All others lie along stalks, and `met-in-spray.ts` knows them.
 */

/**
 * The crown of a plant, out of the number that it has by chance. The year says how many leaves the trees have there, from 0
 * to 1.
 */
export function crownOf(chance: number, plant: Plant, leaves = 1): CrownOfTree {
  const { first, many } = picturesOf(plant.growth);
  const outlines = outlinesOf(plant);
  const early = (Math.imul(chance, 2_654_435_769) >>> 24) / 255;
  return {
    crown: first + ((chance >>> 24) % many),
    isMirrored: chance % 2 === 1,
    leaf: outlines[(chance >>> 9) % outlines.length] ?? 'a blade',
    gone: plant.sheds * (1 - Math.min(1, Math.max(0, leaves * (1 + APART) - APART * early))),
  };
}

/** One tree is ahead of another in autumn and behind it in spring, by so much of the time that it takes all of them. */
const APART = 0.7;

/**
 * The first leaf or stalk that shows at a place, to the right of the middle of a crown and up, or nothing where one sees
 * through it. A crown looks so many times as `long` as a ball would.
 */
export function metInCrown(
  crown: CrownOfTree,
  [right, up]: readonly [number, number],
  long: number,
): MetInCrown | undefined {
  const growth = growthOf(crown);
  if (growth.lies !== 'in clumps') return metInSpray(crown, [right, up], long / longOf(growth.tall));
  // Its picture shows a ball, or something flat, and is stretched as a whole.
  const met = metInClumps(crown, [right, up / long]);
  if (!met) return undefined;
  const [one, other] = met.along.map(([x, y, z]) => [x, y * long, z] as const);
  return one && other && { ...met, along: [one, other] };
}
