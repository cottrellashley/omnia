import { acrossGrid, asDifferences } from '../../contract/grids.ts';
import { type PageName, type TileHeader, VERSION } from '../../contract/pages.ts';
import { FACES, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import { type FaceRings, makeDrawer, nearTo, seenFrom, sideOf } from '../globe/grid.ts';
import { type OnTheWay, ringsOnTheWay } from '../globe/growth.ts';
import { ringOf } from '../globe/ring.ts';
import { squareOf } from '../globe/square.ts';
import { contentPage, type PageFile } from '../page.ts';

/** One key of a layer, to be drawn on the tiles of one level. */
export interface KeyToDraw extends Pick<TileHeader, 'of' | 'part' | 'layer' | 'plate'> {
  readonly shows: OnTheWay;
  readonly level: number;
  /** The tile in which the tiles lie that are to be drawn. Without it they are those of the whole globe. */
  readonly under?: Tile;
}

/** What a key shows on the tiles of a level. Whatever is not here shows nothing of the layer. */
export interface DrawnKey {
  /** The tiles that an outline comes near to. Each has a page. */
  readonly tiles: readonly DrawnTile[];
  /** The pieces of the globe that the layer covers whole. Each is as large as it can be, so its level may be coarser. */
  readonly whole: readonly Tile[];
}

export interface DrawnTile {
  readonly tile: Tile;
  readonly page: PageName;
  /** What comes over the line for it. */
  readonly bytes: number;
}

/** The whole globe, in the six tiles of level 0. */
export const GLOBE: readonly Tile[] = [...FACES.keys()].map((face) => ({ face, level: 0, x: 0, y: 0 }));

const draw = makeDrawer(acrossGrid(TILE_PIXELS));

/** Draws a key, and gives the files of its pages with it. */
export async function drawKey(key: KeyToDraw): Promise<{ drawn: DrawnKey; files: readonly PageFile[] }> {
  const { shows, level, under, ...head } = key;
  const [rings, borders] = [ringsOnTheWay(shows), shows.borders?.map(ringOf)];
  const [tiles, whole, files]: [DrawnTile[], Tile[], PageFile[]] = [[], [], []];
  for (const piece of under ? [under] : GLOBE) {
    for (const [tile, near] of cutUp(piece, seenFrom(piece.face, rings, borders), level)) {
      const shown = typeof near === 'string' ? near : draw(squareOf(tile, TILE_PIXELS), near);
      if (shown === 'whole') whole.push(tile);
      if (typeof shown === 'string') continue;
      const grid = asDifferences(shown, acrossGrid(TILE_PIXELS));
      const page = await contentPage({ contract: VERSION, holds: 'tile', ...head, tile }, [], [grid]);
      tiles.push({ tile, page: page.name, bytes: page.file.length });
      files.push(page);
    }
  }
  return { drawn: { tiles, whole }, files };
}

/** Cuts a tile into those of a level, each with the outlines near it. A piece that none comes near to is left in one. */
function* cutUp(
  tile: Tile,
  rings: FaceRings,
  level: number,
): Generator<[Tile, FaceRings | 'whole' | 'nothing']> {
  const square = squareOf(tile, TILE_PIXELS);
  const near = nearTo(square, rings);
  if (near.every(({ edges }) => edges.length === 0)) yield [tile, sideOf(square, near)];
  else if (tile.level === level) yield [tile, near];
  else for (const quarter of quartersOf(tile)) yield* cutUp(quarter, near, level);
}

/** The four tiles of the next level that lie in a tile. */
export function quartersOf({ face, level, x, y }: Tile): Tile[] {
  const quarter = (right: number, up: number) => ({
    face,
    level: level + 1,
    x: 2 * x + right,
    y: 2 * y + up,
  });
  return [quarter(0, 0), quarter(1, 0), quarter(0, 1), quarter(1, 1)];
}
