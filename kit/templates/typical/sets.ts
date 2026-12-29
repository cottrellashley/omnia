import type { TypicalSet } from '../../../contract/pages.ts';
import { FINEST, pixelAt, TILE_PIXELS } from '../../../contract/tiles.ts';
import type { CoverHere, KindOfGround, StandsHere, TypicalGround } from '../../../contract/typical.ts';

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

export function levelOfCover(radius: number, { covers }: KindOfGround, cover: CoverHere): number {
  const widest = levelOfWidth(radius, ALL_OVER.tile);
  if (cover === covers[0]) return widest;
  return Math.max(widest, levelOfWidth(radius, PATCHES_ACROSS * cover.across));
}

export function sizeOfPatch({ across }: CoverHere): number {
  return across * COUNTS;
}

export function levelOfCrowd(radius: number, { apart }: StandsHere): number {
  return Math.max(levelOfWidth(radius, ALL_OVER.tile), levelOfWidth(radius, MEMBERS_ACROSS * apart));
}

/**
 * How large a crowd counts, in metres. Where they stand close together a wide picture would have too many of them, so they
 * count for less than they are.
 */
export function sizeOfCrowd({ things }: Pick<TypicalGround, 'things'>, stands: StandsHere): number {
  return Math.min(CLOSE * stands.apart, largestOf({ things }, stands));
}

const CLOSE = 0.8;

/** How large the largest is of all that a kind of ground may have standing there. */
export function largestOf({ things }: Pick<TypicalGround, 'things'>, { sort }: StandsHere): number {
  const ofSort = things.filter((thing) => thing.sort === sort);
  return Math.max(0, ...ofSort.map(({ high, wide }) => Math.max(high.most, wide.most)));
}

/** The net that the patches of a tile are drawn on has so many squares, and one more on every side. */
export const SQUARES_OF_NET = 96;

/** All levels that anything is kept under, from the coarsest on. */
export function setsOf(rules: Pick<TypicalGround, 'kinds' | 'things'>, radius: number): readonly TypicalSet[] {
  const byLevel = new Map<number, TypicalSet>();
  const add = (level: number, largest: number, reach: number) => {
    const other = byLevel.get(level) ?? { level, largest: 0, reach: 0 };
    const all = { level, largest: Math.max(other.largest, largest), reach: Math.max(other.reach, reach) };
    byLevel.set(level, all);
  };
  for (const kind of rules.kinds) {
    for (const cover of kind.covers) {
      const level = levelOfCover(radius, kind, cover);
      const size = cover === kind.covers[0] ? ALL_OVER.counts : sizeOfPatch(cover);
      add(level, size, widthOf(radius, level) / SQUARES_OF_NET);
    }
    for (const stands of kind.stands) {
      if (largestOf(rules, stands) === 0) continue;
      add(levelOfCrowd(radius, stands), sizeOfCrowd(rules, stands), largestOf(rules, stands));
    }
  }
  return [...byLevel.values()].sort((one, other) => one.level - other.level);
}
