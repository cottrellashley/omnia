import { LAYERS_A_LEVEL, LAYERS_FROM, MOST_COVERS } from '../../../contract/made.ts';
import type { TypicalSet } from '../../../contract/pages.ts';
import { FINEST, pixelAt, TILE_PIXELS } from '../../../contract/tiles.ts';
import type { KindOfGround, StandsHere, TypicalGround } from '../../../contract/typical.ts';

/*
 * Under which tiles all that lies on made ground is kept, and from how high up it shows.
 *
 * All that covers the ground is told anew at every level, by a net that is twice as fine each time. A level comes out where
 * its squares are a few pixels across. By the time that they are twice as many, the next finer one begins to come out over
 * it. So a picture asks for a few tiles of two levels, however close the eye is.
 *
 * What stands on the ground is kept under one level, by how close together it stands.
 */

/** The net that the covers of a tile are drawn on has so many squares across it. */
export const SQUARES_OF_NET = 64;

/** The widest tiles that covers are told on are at least so wide, in metres. No picture of the ground close by is wider. */
const WIDEST_TILE = 5_000;
/** What is told on those is there in every picture of the ground. So it counts as so many metres large. */
const COUNTS_ALWAYS = 1_024;
/** The squares of the finest net are no more than so many metres wide. From closer by, the eye sees what the ground is made of. */
const FINEST_SQUARE = 0.2;
/** A level begins to come out where so many of its squares go to what is just large enough to be drawn. */
const COUNTS = 0.6;

/** How wide a tile is, in metres. Toward the edges of a face it is less. */
export function widthOf(radius: number, level: number): number {
  return pixelAt(radius, level) * TILE_PIXELS;
}

/** The finest level whose tiles are at least so wide. */
function levelOfWidth(radius: number, metres: number): number {
  let level = 0;
  while (level < FINEST && widthOf(radius, level + 1) >= metres) level += 1;
  return level;
}

/** The levels at which all that covers the ground is told, from the coarsest on. */
export function coversOn(radius: number): readonly TypicalSet[] {
  const first = levelOfWidth(radius, WIDEST_TILE);
  const all: TypicalSet[] = [];
  for (let level = first; level <= FINEST; level += 1) {
    const square = widthOf(radius, level) / SQUARES_OF_NET;
    all.push({ level, largest: level === first ? COUNTS_ALWAYS : COUNTS * square, reach: square });
    if (square <= FINEST_SQUARE) break;
  }
  return all;
}

/** How large the covers on a tile count, in metres. */
export function sizeOfCovers(radius: number, level: number): number {
  return coversOn(radius).find((set) => set.level === level)?.largest ?? 0;
}

/** The layer of what covers a town, by its place in `LAID_ON`, among those that the covers of a kind lie in. */
export function overKinds(laidOn: number): number {
  return LAYERS_FROM.towns + laidOn;
}

/**
 * The layer that a cover lies in, counted from the lowest. A finer level lies over a coarser one, and among the covers of
 * a kind each lies over those before it. So the number of a layer says which cover it is.
 */
export function orderOf(level: number, radius: number, nth: number, cover: number): number {
  return LAYERS_A_LEVEL * (level - levelOfWidth(radius, WIDEST_TILE)) + MOST_COVERS * nth + cover;
}

/** Along a tile stand so many of a crowd, or up to twice as many. */
export const MEMBERS_ACROSS = 40;

export function levelOfCrowd(radius: number, { apart }: Pick<StandsHere, 'apart'>): number {
  return Math.max(levelOfWidth(radius, WIDEST_TILE), levelOfWidth(radius, MEMBERS_ACROSS * apart));
}

/**
 * How large a crowd counts, in metres. Where they stand close together a wide picture would have too many of them, so they
 * count for less than they are.
 */
export function sizeOfCrowd(rules: Pick<TypicalGround, 'things'>, stands: StandsHere): number {
  return Math.min(CLOSE * stands.apart, largestOf(rules, stands));
}

const CLOSE = 0.8;

/** How large the largest is of all that may stand there, in metres. */
export function largestOf({ things }: Pick<TypicalGround, 'things'>, { sort }: StandsHere): number {
  const ofSort = things.filter((thing) => thing.sort === sort);
  return Math.max(0, ...ofSort.map(({ high, wide }) => Math.max(high.most, wide.most)));
}

/** The levels that what stands on the ground is kept under, from the coarsest on. */
export function crowdsOn(
  rules: Pick<TypicalGround, 'kinds' | 'things'>,
  radius: number,
): readonly TypicalSet[] {
  const byLevel = new Map<number, TypicalSet>();
  for (const stands of rules.kinds.flatMap(({ stands }: KindOfGround) => stands)) {
    const reach = largestOf(rules, stands);
    if (reach === 0) continue;
    const level = levelOfCrowd(radius, stands);
    const other = byLevel.get(level) ?? { level, largest: 0, reach: 0 };
    const largest = Math.max(other.largest, sizeOfCrowd(rules, stands));
    byLevel.set(level, { level, largest, reach: Math.max(other.reach, reach) });
  }
  return [...byLevel.values()].sort((one, other) => one.level - other.level);
}

/** The houses of towns are kept under the finest tiles that are at least so wide, in metres. */
const TILE_OF_HOUSES = 250;
/** A house counts as so many metres large, however large it is. So a wide picture does not ask for all houses of a city. */
const HOUSE_COUNTS = 6;
/**
 * From further up solids stand for the houses: first for some in a row, then for some blocks, and at last for four times as
 * many. Each of these is kept under tiles twice as wide as the one before, and counts as twice as large.
 */
const TIMES_COARSER = [1, 2, 3] as const;
/** No part of a house lies further from its middle than this, in metres, and no part of such a solid, by its number. */
const REACH_OF_HOUSES = [40, 130, 170, 170] as const;
/**
 * A coarser solid begins to go before what it stands for is out in full, and is gone when that is. So it counts as if it
 * stood for something so many times as large.
 */
const GOES_SOONER = 1.5;

/** How large a house counts, or a solid that was made coarser so many times, in metres. */
export function sizeOfHouses(coarser: number): number {
  return HOUSE_COUNTS * 2 ** coarser;
}

/** The levels that the houses of towns are kept under, from the coarsest on, or none where a globe has no towns. */
export function housesOnLevels(
  { towns }: Pick<TypicalGround, 'towns'>,
  radius: number,
): readonly TypicalSet[] {
  if (!towns) return [];
  const levelOf = (coarser: number) => levelOfWidth(radius, TILE_OF_HOUSES * 2 ** coarser);
  const solids = TIMES_COARSER.map((coarser): TypicalSet => {
    const finer = sizeOfHouses(coarser - 1);
    const largest = sizeOfHouses(coarser);
    return { level: levelOf(coarser), largest, reach: REACH_OF_HOUSES[coarser], for: GOES_SOONER * finer };
  });
  return [...solids.reverse(), { level: levelOf(0), largest: sizeOfHouses(0), reach: REACH_OF_HOUSES[0] }];
}

/** How many times coarser than houses that is which stands in a tile: 0 where that is the houses themselves. */
export function timesCoarser(radius: number, level: number): number {
  return levelOfWidth(radius, TILE_OF_HOUSES) - level;
}
