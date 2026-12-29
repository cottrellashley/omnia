import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseAllDocuments } from 'yaml';
import { GUTTER } from '../../contract/grids.ts';
import { ACROSS_COLOUR, BYTES_IN_PICTURE, fromFolded } from '../../contract/pictures.ts';
import { type Direction, FACES, TILE_PIXELS } from '../../contract/tiles.ts';
import { type FoldedTile, tilesInFolded } from '../../cook/map/folded.ts';

/* The folded sheets of the pictures from above, read as the cook reads them. Places are told in degrees. */

const FOLDER = resolve(import.meta.dirname, '../../content/cosmos');

/** What a recipe says of a sheet, as far as it is needed here. */
interface SheetTold {
  readonly face: number;
  readonly level: number;
  readonly x: number;
  readonly y: number;
  readonly across: number;
  readonly up: number;
  readonly folded: string;
  /** From which year to which it is seen. The usual look has none. */
  readonly life?: { readonly start?: number; readonly end?: number };
}

export interface Sheet extends SheetTold {
  /** The colours of its tiles, in rows from the top down. */
  readonly tiles: readonly Uint8Array[];
}

/** The sheets of a body at one level: those of its usual look, or those that belong to a year alone. */
export function sheetsOf(body: string, wanted: number, year?: number): readonly Sheet[] {
  const recipe = parseAllDocuments(readFileSync(resolve(FOLDER, `${body}.yaml`), 'utf8'));
  const { sheets = [] } = recipe.map((one) => one.toJS()?.picture).find((one) => one) ?? {};
  return (sheets as readonly SheetTold[])
    .filter(({ level, life }) => level === wanted && (year === undefined ? !life : isWithin(year, life)))
    .map((told) => {
      const file = new Uint8Array(readFileSync(resolve(FOLDER, told.folded)));
      const { value = [], fault } = tilesInFolded(file, told.across * told.up, { bytes: [BYTES_IN_PICTURE] });
      if (fault) throw new Error(`${told.folded}: ${fault}`);
      const coloursOf = (tile: FoldedTile) => (tile && fromFolded(tile).value?.colour) ?? new Uint8Array();
      return { ...told, tiles: value.map(coloursOf) };
    });
}

function isWithin(year: number, life: SheetTold['life']): boolean {
  return life !== undefined && year >= (life.start ?? year) && year < (life.end ?? year + 1);
}

/** The face that a place lies on, and how far it is from its left edge and from its top, as shares of it. */
function placeOn(lon: number, lat: number) {
  const [east, north] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  const way = [Math.cos(north) * Math.cos(east), Math.cos(north) * Math.sin(east), Math.sin(north)] as const;
  const along = (axis: Direction) => axis[0] * way[0] + axis[1] * way[1] + axis[2] * way[2];
  const nearest = FACES.reduce((best, face) => (along(face.middle) > along(best.middle) ? face : best));
  const share = (axis: Direction) => 0.5 + Math.atan(along(axis) / along(nearest.middle)) / (Math.PI / 2);
  return { face: FACES.indexOf(nearest), right: share(nearest.right), down: 1 - share(nearest.up) };
}

/** Red, green, blue and the shore of a level at a place, from 0 to 255: the mean over so many pixels each way round it. */
export function lookedUp(sheets: readonly Sheet[], lon: number, lat: number, wide = 0): readonly number[] {
  const { face, right, down } = placeOn(lon, lat);
  for (const sheet of sheets) {
    // The place in the whole face, told in tiles from its left and from its top. One on the last edge counts to the last tile.
    const side = 2 ** sheet.level;
    const [column, row] = [right, down].map((share) => Math.min(side - 1, Math.floor(share * side))) as [
      number,
      number,
    ];
    const inSheet = [column - sheet.x, row - (side - sheet.y - sheet.up)] as const;
    if (sheet.face !== face || inSheet[0] < 0 || inSheet[0] >= sheet.across) continue;
    if (inSheet[1] < 0 || inSheet[1] >= sheet.up) continue;
    const tile = sheet.tiles[inSheet[1] * sheet.across + inSheet[0]] as Uint8Array;
    const pixel = (within: number, off: number) => {
      return Math.min(ACROSS_COLOUR - 1, Math.max(0, GUTTER + Math.floor(within * TILE_PIXELS) + off));
    };
    const sum = [0, 0, 0, 0];
    for (let y = -wide; y <= wide; y += 1) {
      for (let x = -wide; x <= wide; x += 1) {
        const at = pixel(down * side - row, y) * ACROSS_COLOUR + pixel(right * side - column, x);
        for (const part of [0, 1, 2, 3]) sum[part] = (sum[part] as number) + (tile[4 * at + part] as number);
      }
    }
    return sum.map((part) => part / (2 * wide + 1) ** 2);
  }
  throw new Error(`No sheet of level ${sheets[0]?.level} holds the place at ${lon}, ${lat}.`);
}

/** How bright a colour is, from 0 to 255. */
export const light = ([red = 0, green = 0, blue = 0]: readonly number[]) => (red + green + blue) / 3;
