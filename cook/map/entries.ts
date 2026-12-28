import type { TileEntry } from '../../contract/directory.ts';
import { type PageLink, tileOver, tilesUnder } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { cutsOf, type Shown } from './cuts.ts';
import { type DrawnKey, GLOBE } from './drawing.ts';
import { type Key, levelsInTime } from './keys.ts';

/** What one plate carries in a layer, or none does, as it is drawn on the tiles of one level at every key. */
export interface DrawnLayer {
  readonly layer: string;
  readonly plate?: string;
  /**
   * Whether it tells a tile, which is given in one word. Without this it tells every tile. A picture has some lots of tiles
   * that change on dates of their own. Then each lot is told by one of these, and they all go by one name.
   */
  tells?(tile: string): boolean;
  readonly keys: readonly Key[];
  /** The first instant that the last key does not serve. */
  readonly end: ExactDate;
  readonly drawn: readonly DrawnKey[];
}

/** What a page of the directory says of the tiles in one tile. */
export interface TilePage {
  readonly over: Tile;
  readonly entries: readonly TileEntry[];
}

/**
 * The pages of the directory for the tiles of a map, from its layers at every level.
 *
 * A tile that no outline ever comes near to looks like the tile over it, and so does everything in it. So there is more to
 * say of the quarters of a tile only where some layer has a grid on that tile. A page that is there tells every layer of
 * each of its tiles, so whoever holds it needs no other to read it.
 */
export function tilePages(levels: readonly (readonly DrawnLayer[])[]): TilePage[] {
  const pages = new Map<string, { over: Tile; entries: TileEntry[] }>();
  const open = (over: Tile) => {
    if (!pages.has(wordOf(over))) pages.set(wordOf(over), { over, entries: [] });
  };
  GLOBE.forEach(open);
  for (const [level, layers] of levels.entries()) {
    const tellers = layers.map(tellerOf);
    for (const page of [...pages.values()]) {
      const tiles = tilesUnder(page.over).filter((tile) => tile.level === level);
      for (const { tile, entries, hasPage } of tellers.flatMap((tell) => tiles.map(tell))) {
        page.entries.push(...entries);
        if (hasPage && level + 1 < levels.length) open(pageBelow(tile));
      }
    }
  }
  return [...pages.values()];
}

/** The tile whose page of the directory speaks of the quarters of a tile. It is one page for all four. */
export function pageBelow({ face, level, x, y }: Tile): Tile {
  return tileOver({ face, level: level + 1, x: 2 * x, y: 2 * y });
}

interface ToldTile {
  readonly tile: Tile;
  readonly entries: readonly TileEntry[];
  /** Whether it has a page at any date. */
  readonly hasPage: boolean;
}

/** Tells all that there is to say of a layer on any tile of its level, at every level in time. */
function tellerOf({ layer, plate, keys, end, drawn, tells }: DrawnLayer): (tile: Tile) => ToldTile {
  const levels = levelsInTime(keys, end);
  const lookers = drawn.map(lookerInto);
  return (tile) => {
    if (tells && !tells(wordOf(tile))) return { tile, entries: [], hasPage: false };
    const shown = lookers.map((look) => look(tile));
    const entries: TileEntry[] = [];
    for (const [halved, kept] of levels.entries()) {
      const cuts = cutsOf(keys, kept, shown);
      // A level in time that would say the same as the one before it is left out.
      if (JSON.stringify(cuts) === JSON.stringify(entries.at(-1)?.cuts)) continue;
      entries.push({ layer, ...(plate !== undefined && { plate }), tile, halved, cuts, end });
    }
    return { tile, entries, hasPage: shown.some((piece) => 'page' in piece) };
  };
}

/** Finds what a key shows on any tile of its level. */
function lookerInto({ tiles, whole }: DrawnKey): (tile: Tile) => Shown<PageLink> {
  const pages = new Map(tiles.map(({ tile, page, bytes }) => [wordOf(tile), { page, bytes }]));
  const covered = new Set(whole.map(wordOf));
  return (tile) => {
    const page = pages.get(wordOf(tile));
    if (page) return page;
    for (let { face, level, x, y } = tile; level >= 0; level -= 1) {
      if (covered.has(wordOf({ face, level, x, y }))) return { whole: true };
      [x, y] = [x >> 1, y >> 1];
    }
    return { nothing: true };
  };
}

/** A tile in one word, which a map or a set can go by. */
export function wordOf({ face, level, x, y }: Tile): string {
  return `${face} ${level} ${x} ${y}`;
}

export function eachOnce(tiles: readonly Tile[]): Tile[] {
  return [...new Map(tiles.map((tile) => [wordOf(tile), tile])).values()];
}
