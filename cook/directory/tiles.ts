import type { TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Tile } from '../../contract/tiles.ts';
import { GLOBE } from '../map/drawing.ts';
import { eachOnce, pageBelow, wordOf } from '../map/entries.ts';
import type { Directory } from './reader.ts';

/** A map, as whoever looks for its tiles knows it. */
export interface MapToRead {
  readonly of: Id;
  readonly name: string;
  readonly finest: number;
}

/** A page of the directory for the tiles in one tile, or what is wrong where it should be there and is not. */
export type TilePageRead =
  | { readonly over: Tile; readonly entries: readonly TileEntry[]; readonly fault?: undefined }
  | { readonly over: Tile; readonly entries?: undefined; readonly fault: string };

/** Every page of the directory for the tiles of a map, from the faces of its globe down. */
export async function tilePagesOf(directory: Directory, map: MapToRead): Promise<TilePageRead[]> {
  const pages: TilePageRead[] = [];
  for (let next = GLOBE; next.length > 0; ) {
    const read = await Promise.all(
      next.map(async (over): Promise<TilePageRead> => {
        const address = { holds: 'tiles', of: map.of, part: map.name, tile: over } as const;
        const { value: entries, fault } = await directory.read(address);
        return entries ? { over, entries } : { over, fault };
      }),
    );
    pages.push(...read);
    // Wherever a tile has a grid, there is more to say of its quarters: in the same page, or in one further down.
    const below = read.flatMap(({ over, entries = [] }) => {
      const open = entries.filter(({ tile, cuts }) => {
        return tile.level < map.finest && cuts.some((cut) => 'page' in cut);
      });
      return open.map(({ tile }) => pageBelow(tile)).filter((next) => wordOf(next) !== wordOf(over));
    });
    next = eachOnce(below);
  }
  return pages;
}
