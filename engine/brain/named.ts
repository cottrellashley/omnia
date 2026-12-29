import type { LivesOutside } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { MapOutside } from '../../contract/outside.ts';
import { type PageAddress, tileOver } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { Known } from '../plan/known.ts';
import { isCutIn, quarterOf } from './entries.ts';

/*
 * Which pages of the directory have to be there, by the pages that are held.
 *
 * Mostly nobody knows beforehand whether a page lies at an address, and "nothing" is an answer like any other. But some
 * pages say of others that they are there. Where one of those is held, a host that has no such page is at fault, as it can
 * be while a release goes up or comes down.
 */

/** Whether a page that is held says that there is one at an address. */
export function isNamed(known: Known, { holds, of, part, tile, piece }: PageAddress): boolean {
  // A material is asked for only where a thing that is held is made of it, and the cook writes a page for each of those.
  if (holds === 'material') return true;
  if (of === undefined) return false;
  // Every thing that a page tells of has a page of its own.
  if (holds === 'thing') return known.outside(of) !== undefined;
  if (part === undefined || !tile) return false;
  if (holds === 'lives' && piece !== undefined) {
    const lives = known.outside(of)?.lives?.find(({ plate }) => plate === part);
    return lives !== undefined && isNamedOfLives(known, of, lives, tile, piece);
  }
  const map = holds === 'tiles' && tiledOf(known, of, part);
  return map ? isNamedOfTiles(known, of, map, tile, piece) : false;
}

type Tiled = Pick<MapOutside, 'name' | 'finest' | 'pieces'>;

/** A map with all its tiles. The heights of a ground stand in the pages of its cover, and go on to finer levels. */
function tiledOf(known: Known, of: Id, part: string): Tiled | undefined {
  const { maps = [], ground } = known.outside(of) ?? {};
  const map = maps.find(({ name }) => name === part);
  const heights = ground?.name === part ? ground.heights : undefined;
  if (!heights) return map;
  return { name: part, ...map, finest: Math.max(heights.finest, map?.finest ?? 0) };
}

/**
 * Each face of a map has a page. Any other tile has one where a grid lies on a quarter of it, on any of its dates, and
 * there are finer tiles under that.
 */
function isNamedOfTiles(known: Known, of: Id, map: Tiled, tile: Tile, piece?: number): boolean {
  if (tile.level === 0) return true;
  if (tile.level + 1 >= map.finest) return false;
  const quarters = quartersOf(tile);
  const over = tileOver(quarters[0]);
  return piecesWith(map, over, tile, piece).some((piece) => {
    const entries = known.tiles(of, map.name, over, piece);
    return entries !== undefined && quarters.some((quarter) => isCutIn(entries, quarter));
  });
}

/** The pieces of the dates of the page over one tile that share a date with a piece of the page over another. */
function piecesWith(
  { pieces }: Pick<Tiled, 'pieces'>,
  over: Tile,
  tile: Tile,
  piece = 0,
): (number | undefined)[] {
  if (!pieces) return [undefined];
  const [wide, own] = [over, tile].map(({ level }) => pieces.together[level] ?? 1) as [number, number];
  const first = Math.floor((piece * own) / wide);
  const last = Math.floor(((piece + 1) * own - 1) / wide);
  return Array.from({ length: last - first + 1 }, (_, at) => first + at);
}

/**
 * The page of the tile over a tile says whether that has one. And where a quarter of a tile has one for the same dates, so
 * has the tile. At the coarsest level nothing else says so.
 */
function isNamedOfLives(
  known: Known,
  of: Id,
  { plate, pieces }: LivesOutside,
  tile: Tile,
  piece: number,
): boolean {
  const entryOf = (tile: Tile, piece: number) => {
    const entry = known.lives(of, plate, tile, piece);
    return entry === 'none' ? undefined : entry;
  };
  const over = quarterOf(tile);
  const above = over ? piecesWith({ pieces }, over, tile, piece) : [];
  const isSaid = above.some((piece = 0) => {
    return over && entryOf(over, piece)?.below[(tile.x & 1) + 2 * (tile.y & 1)];
  });
  if (isSaid) return true;
  const { together } = pieces;
  if (together[tile.level] !== together[tile.level + 1]) return false;
  return quartersOf(tile).some((quarter) => entryOf(quarter, piece) !== undefined);
}

function quartersOf({ face, level, x, y }: Tile): [Tile, Tile, Tile, Tile] {
  const quarter = (right: number, up: number) => ({
    face,
    level: level + 1,
    x: 2 * x + right,
    y: 2 * y + up,
  });
  return [quarter(0, 0), quarter(1, 0), quarter(0, 1), quarter(1, 1)];
}
