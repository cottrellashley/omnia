import type { LivesEntry, LivesOutside } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { Tile } from '../../contract/tiles.ts';
import { addSpan, type Stretch, spanOf } from '../../contract/time/dates.ts';
import { notchAt } from '../../contract/time/notches.ts';
import type { Block } from '../block.ts';
import type { Directory } from '../directory/reader.ts';
import { wordOf } from '../map/entries.ts';
import { stretchOf } from '../map/keys.ts';
import type { Memory } from '../work/record.ts';
import { placed } from './pages.ts';
import { reachesOf, tilesReached } from './place.ts';
import type { Stands } from './standing.ts';

/** What a page of the directory for what stands on the ground speaks of. */
export interface TileInPiece {
  readonly tile: Tile;
  readonly piece: number;
}

/** Such a page, or nothing where one should be there and is not. */
export interface LivesPageRead extends TileInPiece {
  readonly entry: LivesEntry | undefined;
}

/**
 * The tiles of the coarsest level that anything stands in or reaches into, for each piece of the dates. They are worked
 * out from the recipes, so nothing can be missing from the directory without being missed here.
 */
export async function firstTiles(
  block: Block,
  stands: Stands,
  memory: Memory,
  of: Id,
  { plate, radius, coarsest, pieces }: LivesOutside,
): Promise<TileInPiece[]> {
  const { release } = block;
  const found = new Map<string, TileInPiece>();
  const find = (tiles: readonly Tile[], { from, to }: Stretch) => {
    const [first, last] = [notchAt(pieces, from), notchAt(pieces, addSpan(to, spanOf(-1n)))];
    for (const tile of tiles) {
      for (let piece = first; piece <= last; piece += 1) {
        found.set(`${piece} ${wordOf(tile)}`, { tile, piece });
      }
    }
  };
  for (const { value: carried } of await stands(block, of, memory)) {
    if (carried.plate !== plate) continue;
    for (const stay of placed(carried, release)) {
      const tiles = reachesOf(stay, radius).flatMap((one) => tilesReached(one, coarsest));
      find(tiles, stretchOf(stay.life, release.present));
    }
    for (const { tiles, pages } of carried.made ?? []) {
      for (const { entry, own } of pages) {
        find(
          own.map((at) => tileAbove(tiles[at] as Tile, coarsest)),
          entry.dates,
        );
      }
    }
  }
  return [...found.values()];
}

/** The tile of a coarser level that a tile lies in. */
function tileAbove({ face, level, x, y }: Tile, coarser: number): Tile {
  const times = 2 ** (level - coarser);
  return { face, level: coarser, x: Math.floor(x / times), y: Math.floor(y / times) };
}

/** Says of which plates something stands on, and the outside of the body tells nobody. */
export async function platesUntold(
  block: Block,
  directory: Directory,
  stands: Stands,
  memory: Memory,
): Promise<string[]> {
  const untold: string[] = [];
  for (const of of block.things) {
    const carried = await stands(block, of, memory);
    const plates = carried.flatMap(({ value: { plate, standing, made } }) => {
      return standing.length > 0 || made ? [plate] : [];
    });
    if (plates.length === 0) continue;
    const { value } = await directory.read({ holds: 'thing', of });
    const outside = value?.[0]?.way.find(({ id }) => id === of);
    for (const plate of plates) {
      if (outside?.lives?.some((lives) => lives.plate === plate)) continue;
      untold.push(`The outside of "${of}" does not say that anything stands on its plate "${plate}".`);
    }
  }
  return untold;
}

/** Every page of the directory for what stands on a plate, from some tiles down. */
export async function livesPagesOf(
  directory: Directory,
  of: Id,
  { plate }: LivesOutside,
  first: readonly TileInPiece[],
): Promise<LivesPageRead[]> {
  const pages: LivesPageRead[] = [];
  for (let next = first; next.length > 0; ) {
    const read = await Promise.all(
      next.map(async ({ tile, piece }): Promise<LivesPageRead> => {
        const { value } = await directory.read({ holds: 'lives', of, part: plate, tile, piece });
        return { tile, piece, entry: value?.[0] };
      }),
    );
    pages.push(...read);
    next = read.flatMap(({ tile, piece, entry }) => {
      const { face, level, x, y } = tile;
      return (entry?.below ?? []).flatMap((isThere, at): TileInPiece[] => {
        const quarter = { face, level: level + 1, x: 2 * x + (at % 2), y: 2 * y + Math.floor(at / 2) };
        return isThere ? [{ tile: quarter, piece }] : [];
      });
    });
  }
  return pages;
}
