import type { TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { MapOutside } from '../../contract/outside.ts';
import type { Tile } from '../../contract/tiles.ts';
import { type MapPiece, type MapPieces, piecesOver } from '../../contract/tiles-by-date.ts';
import { opensBelow } from '../map/by-date.ts';
import { GLOBE } from '../map/drawing.ts';
import { wordOf } from '../map/entries.ts';
import type { Directory } from './reader.ts';

/** A map, as whoever looks for its tiles knows it. */
export interface MapToRead extends Pick<MapOutside, 'name' | 'finest'> {
  readonly of: Id;
  /**
   * How its pages are cut by date, as its outside tells it. Whoever leaves this out finds no page of a map that is cut, so
   * it always has to be said. It is `undefined` where one page tells all the dates of its tiles.
   */
  readonly pieces: MapPieces | undefined;
}

/** One page of the directory for the tiles of a map: the tile that stands over them, and the piece of the dates. */
interface TilePagePlace extends MapPiece {
  readonly over: Tile;
}

/** A page of the directory for the tiles in one tile, or what is wrong where it should be there and is not. */
export type TilePageRead = TilePagePlace &
  (
    | { readonly entries: readonly TileEntry[]; readonly fault?: undefined }
    | { readonly entries?: undefined; readonly fault: string }
  );

/** Every page of the directory for the tiles of a map, on all its dates, from the faces of its globe down. */
export async function tilePagesOf(directory: Directory, map: MapToRead): Promise<TilePageRead[]> {
  const { finest, pieces } = map;
  const cut = { finest, ...(pieces && { pieces }) };
  const pages: TilePageRead[] = [];
  let next = GLOBE.flatMap((over): TilePagePlace[] => {
    return piecesOver(cut, over).map((piece) => ({ over, ...piece }));
  });
  while (next.length > 0) {
    const read = await Promise.all(
      next.map(async (place): Promise<TilePageRead> => {
        const { value: entries, fault } = await directory.read(addressOf(map, place));
        return entries ? { ...place, entries } : { ...place, fault };
      }),
    );
    pages.push(...read);
    const below = new Map<string, TilePagePlace>();
    for (const page of read) {
      if (!page.entries) continue;
      for (const { below: over, ...piece } of opensBelow(cut, page)) {
        below.set(`${wordOf(over)} ${piece.piece}`, { over, ...piece });
      }
    }
    next = [...below.values()];
  }
  return pages;
}

/** Where a page of the directory for the tiles of a map lies. A map that is not cut by date names no piece. */
export function addressOf(
  { of, name: part }: Pick<MapToRead, 'of' | 'name'>,
  { over, piece }: TilePagePlace,
) {
  return { holds: 'tiles', of, part, tile: over, ...(piece !== undefined && { piece }) } as const;
}
