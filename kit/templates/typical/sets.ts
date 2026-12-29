import { FINEST, pixelAt, TILE_PIXELS } from '../../../contract/tiles.ts';
import type { KindOfGround, Typical, TypicalCover, TypicalCrowd } from '../../../contract/typical.ts';

/*
 * Under which tiles all that lies on made ground is kept.
 *
 * A patch comes out of the ground when it is a few pixels across, and then a picture has a few tiles of its sort in it. So
 * whatever is of one size shares its pages, and a picture asks for no more of them close by than from high above.
 */

/** A tile is so many times as wide as the patches in it, or up to twice as many times. */
const PATCHES_ACROSS = 17;
/** And so many of a crowd stand along it, or up to twice as many. */
export const MEMBERS_ACROSS = 40;

/** A patch begins to come out once this share of its width is as large as what stands on a ground has to be. */
const COUNTS = 1 / 4;

/**
 * What covers all of a kind is there in every picture of the ground. So it counts as so many metres large, and its tiles are
 * at least so many metres wide. A picture of the ground is no wider than two and a half of those.
 */
export const ALL_OVER = { counts: 1_024, tile: 5_000 } as const;

/** What is kept under the tiles of one level. */
export interface SetOfStays {
  readonly level: number;
  /** The size in metres of the largest of it. */
  readonly largest: number;
  /** How far any of it reaches out of its tile, in metres. */
  readonly reach: number;
}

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

export function levelOfCover(radius: number, { covers }: KindOfGround, cover: TypicalCover): number {
  const widest = levelOfWidth(radius, ALL_OVER.tile);
  if (cover === covers[0]) return widest;
  return Math.max(widest, levelOfWidth(radius, PATCHES_ACROSS * cover.across));
}

export function sizeOfPatch({ across }: TypicalCover): number {
  return across * COUNTS;
}

export function levelOfCrowd(radius: number, { apart }: TypicalCrowd): number {
  return Math.max(levelOfWidth(radius, ALL_OVER.tile), levelOfWidth(radius, MEMBERS_ACROSS * apart));
}

/** By how much the largest of a crowd is larger than what its rules say, and the smallest is smaller. */
export const VARIES = 0.4;

/**
 * How large a crowd counts, in metres. Where they stand close together a wide picture would have too many of them, so they
 * count for less than they are.
 */
export function sizeOfCrowd({ high, wide, apart }: TypicalCrowd): number {
  return Math.min(CLOSE * apart, Math.max(high, wide) * (1 + VARIES));
}

const CLOSE = 0.8;

/** The net that the patches of a tile are drawn on has so many squares, and one more on every side. */
export const SQUARES_OF_NET = 96;

/** All levels that anything is kept under, from the coarsest on. */
export function setsOf({ kinds }: Pick<Typical, 'kinds'>, radius: number): readonly SetOfStays[] {
  const byLevel = new Map<number, SetOfStays>();
  const add = (level: number, largest: number, reach: number) => {
    const other = byLevel.get(level) ?? { level, largest: 0, reach: 0 };
    const all = { level, largest: Math.max(other.largest, largest), reach: Math.max(other.reach, reach) };
    byLevel.set(level, all);
  };
  for (const kind of kinds) {
    for (const cover of kind.covers) {
      const level = levelOfCover(radius, kind, cover);
      const size = cover === kind.covers[0] ? ALL_OVER.counts : sizeOfPatch(cover);
      add(level, size, widthOf(radius, level) / SQUARES_OF_NET);
    }
    for (const crowd of kind.crowds) {
      add(levelOfCrowd(radius, crowd), sizeOfCrowd(crowd), Math.max(crowd.high, crowd.wide) * (1 + VARIES));
    }
  }
  return [...byLevel.values()].sort((one, other) => one.level - other.level);
}
