import type { Tile } from '../../contract/tiles.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

/** The pictures that lie ahead. Each is given as all the tiles of one level that it shows, nearest to its middle first. */
export interface Ahead<T extends Tile> {
  /**
   * What is shown so many ms after the moment at which a page that is asked for now can be drawn, if the view goes on as
   * it goes now.
   */
  after(ms: number): readonly T[];
  /** What the picture of now would show if it were so many times as wide. */
  wider(times: number): readonly T[];
}

/** A tile to ask for. */
export interface Wanted<T extends Tile> {
  readonly tile: T;
  /** It is wanted for the date of the picture that lies so many ms ahead. */
  readonly after: number;
}

/** How far apart the pictures lie that are looked at, in ms. What is out of the picture that soon is not worth asking for. */
export const STEP = 150;

/** How many levels coarser than its picture a tile can be and still be true, stretched as far as the limit allows. */
const STILL_TRUE = Math.log2(limits.pictures.stretch.upToTimes);

/**
 * The tiles of a map to ask for next, first things first. Whoever asks takes as many as the line has room for, and
 * starts anew as the view moves on.
 *
 * `isComing` says whether a tile is here or on its way, with what it shows at the date of that picture. It has to say so
 * at once of each tile that was taken from here, and always of one that the release does not have.
 */
export function* nextTiles<T extends Tile>(
  ahead: Ahead<T>,
  isComing: (tile: T, after: number) => boolean,
): Generator<Wanted<T>, void> {
  const [now, soon, later] = [ahead.after(0), ahead.after(STEP), ahead.after(2 * STEP)];
  // Before all else no place may be without a tile that is still true.
  yield* missing(soon, STILL_TRUE, STEP);
  yield* missing(later, STILL_TRUE, 2 * STEP);
  // Then the picture itself, as far as a step later still shows it, and the tiles right over it that it is mixed with.
  yield* missing(soon, finer(soon, now), 0);
  yield* missing(soon, finer(soon, now) + 1, 0);
  // Then what lies round it, for a drag and for the way out.
  yield* missing(ahead.wider(2), 1, 0);
  for (const times of [4, 8, 16]) yield* missing(ahead.wider(times), STILL_TRUE, 0);
  // Then what lies further on.
  yield* missing(later, finer(later, soon), STEP);
  const last = ahead.after(3 * STEP);
  yield* missing(last, finer(last, later), 2 * STEP);

  /** What is not coming yet of a picture that is so many levels coarser. */
  function* missing(tiles: readonly T[], levels: number, after: number): Generator<Wanted<T>, void> {
    for (const tile of tiles) {
      const wanted = over(tile, levels);
      if (!isComing(wanted, after)) yield { tile: wanted, after };
    }
  }
}

/** How many levels finer one picture is than another. On the way out it is no finer, and that is 0. */
function finer(one: readonly Tile[], other: readonly Tile[]): number {
  return Math.max(0, (one[0]?.level ?? 0) - (other[0]?.level ?? 0));
}

/** The tile so many levels coarser that a tile lies in, or else the coarsest. */
function over<T extends Tile>(tile: T, levels: number): T {
  const up = Math.min(levels, tile.level);
  return { ...tile, level: tile.level - up, x: tile.x >> up, y: tile.y >> up };
}
