import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseAllDocuments } from 'yaml';
import { GUTTER } from '../../contract/grids.ts';
import { snowOf } from '../../contract/ground-by-date.ts';
import {
  ACROSS_COLOUR,
  ACROSS_GROUND,
  ALWAYS,
  asFolded,
  BYTES_IN_PICTURE,
  BYTES_IN_SMOOTH_TIMES,
  BYTES_IN_TIMES,
  changedBy,
  fromFolded,
  type Picture,
} from '../../contract/pictures.ts';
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
  readonly times?: string;
  /** From which year to which it is seen. The usual look has none. */
  readonly life?: { readonly start?: number; readonly end?: number };
  /** From which year to which each of its spots comes to its usual look. Only a sheet of the ground before says so. */
  readonly before?: { readonly start: number; readonly end: number };
}

export interface Sheet extends SheetTold {
  /** What its tiles tell, four numbers for a pixel, in rows from the top down. */
  readonly tiles: readonly Uint8Array[];
}

/** The sheets of a body at one level: those of its usual look, or those that belong to a year alone. */
export function sheetsOf(body: string, wanted: number, year?: number): readonly Sheet[] {
  return toldOf(body)
    .filter(({ level, life, before }) => {
      return level === wanted && !before && (year === undefined ? !life : isWithin(year, life));
    })
    .map((told) => ({ ...told, tiles: tilesOf(told).map((tile) => tile?.colour ?? new Uint8Array()) }));
}

/** What changes with the date in the sheets of the usual look of a body at one level. */
export function changesOf(body: string, wanted: number): readonly Sheet[] {
  // It follows after the ground of its tile, so it is read behind one that says nothing.
  const [colour, ground] = [ACROSS_COLOUR, ACROSS_GROUND].map((across) => new Uint8Array(4 * across ** 2));
  const nothing = asFolded({
    colour: colour as Uint8Array<ArrayBuffer>,
    ground: ground as Uint8Array<ArrayBuffer>,
  });
  return toldOf(body)
    .filter(({ level, life, before }) => level === wanted && !life && !before)
    .map((told) => {
      const bytes = [BYTES_IN_TIMES, BYTES_IN_SMOOTH_TIMES];
      return {
        ...told,
        tiles: tilesIn(told, told.times ?? '', { bytes }).map((tile = new Uint8Array()) => {
          const both = new Uint8Array(nothing.length + tile.length);
          both.set(nothing);
          both.set(tile, nothing.length);
          return fromFolded(both).value?.times ?? new Uint8Array();
        }),
      };
    });
}

function toldOf(body: string): readonly SheetTold[] {
  const recipe = parseAllDocuments(readFileSync(resolve(FOLDER, `${body}.yaml`), 'utf8'));
  return recipe.map((one) => one.toJS()?.picture).find((one) => one)?.sheets ?? [];
}

/** The tiles of a sheet, in rows from the top down. A sheet of the ground before leaves out those that never changed. */
function tilesOf(told: SheetTold): readonly (Picture | undefined)[] {
  const tiles = tilesIn(told, told.folded, { bytes: [BYTES_IN_PICTURE], canLack: told.before !== undefined });
  return tiles.map((tile) => tile && fromFolded(tile).value);
}

function tilesIn(
  { across, up }: SheetTold,
  path: string,
  told: Parameters<typeof tilesInFolded>[2],
): readonly FoldedTile[] {
  const file = new Uint8Array(readFileSync(resolve(FOLDER, path)));
  const { value = [], fault } = tilesInFolded(file, across * up, told);
  if (fault) throw new Error(`${path}: ${fault}`);
  return value;
}

/** What the picture of the Earth tells of what changes with the date, at the finest level that holds all of it. */
export function changesOfEarth(): readonly Sheet[] {
  ofEarth ??= changesOf('earth', 4);
  return ofEarth;
}
/** It is read once it is asked for. */
let ofEarth: readonly Sheet[] | undefined;

/** By how much a sea freezes more easily with the most ice on the world. The shader says it. */
const COLDER = Number(
  /const ICE_COLDER = ([\d.]+);/.exec(
    readFileSync(resolve(import.meta.dirname, '../../kit/shaders/by-date.wgsl'), 'utf8'),
  )?.[1],
);

/** On how many days of a year ice lies on the sea of the Earth at a place, with this share of the most ice on the world. */
export function daysOfIce(lon: number, lat: number, share: number): number {
  const [number = 0, , , old = 0] = lookedUp(changesOfEarth(), lon, lat, 1);
  if (old / 255 + share > 1.005) return 365;
  const under = Math.min(1, Math.max(-1, (snowOf(number) + COLDER * share) / Math.sin(LEAN)));
  return (365 * Math.acos(-under)) / Math.PI;
}
const LEAN = (23.44 * Math.PI) / 180;

/** How a spot was before it came to its usual look. */
export interface SpotBefore {
  /** The years in which its shore and its colours were half changed. What has always been as it is now has none. */
  readonly shoreCame: number | undefined;
  readonly coloursCame: number | undefined;
  readonly colour: readonly number[];
  readonly isLand: boolean;
}

/** Looks places up in the ground before of a body, on sheets that each hold a whole face at this level. */
export function groundBefore(body: string, wanted: number): (lon: number, lat: number) => SpotBefore {
  const sheets = toldOf(body)
    .filter(({ level, before }) => level === wanted && before)
    .map((told) => ({ ...told, tiles: tilesOf(told) }));
  return (lon, lat) => {
    const { face, right, down } = placeOn(lon, lat);
    const sheet = sheets.find((one) => one.face === face);
    if (!sheet?.before) throw new Error(`No sheet of level ${wanted} says how ${lon}, ${lat} was before.`);
    const [column, row] = [Math.floor(right * sheet.across), Math.floor(down * sheet.up)];
    const tile = sheet.tiles[row * sheet.across + column];
    if (!tile) return { shoreCame: undefined, coloursCame: undefined, colour: [], isLand: false };
    const pixel = (across: number, gutter: number) => {
      const [x, y] = [right * sheet.across - column, down * sheet.up - row];
      const within = across - 2 * gutter;
      return 4 * ((gutter + Math.floor(y * within)) * across + gutter + Math.floor(x * within));
    };
    const [at, told] = [pixel(ACROSS_COLOUR, GUTTER), pixel(ACROSS_GROUND, GUTTER / 2)];
    return {
      shoreCame: yearOf(tile.ground[told + 2] as number, sheet.before),
      coloursCame: yearOf(tile.ground[told + 3] as number, sheet.before),
      colour: [...tile.colour.subarray(at, at + 3)],
      isLand: (tile.colour[at + 3] as number) > 127.5,
    };
  };
}

/** The year in which a spot with such a number is half changed. */
function yearOf(number: number, { start, end }: { readonly start: number; readonly end: number }) {
  if (number <= ALWAYS) return undefined;
  const years = Array.from({ length: end - start + 1 }, (_, at) => start + at);
  return years.find((year) => changedBy((year - start) / (end - start), number) >= 0.5) ?? end;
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

/** The four numbers of a level at a place, from 0 to 255: the mean over so many pixels each way round it. */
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
    // What changes with the date has half as many pixels each way as the colours have.
    const wider = ACROSS_COLOUR / Math.sqrt(tile.length / 4);
    const pixel = (within: number, off: number) => {
      const here = Math.floor((GUTTER + within * TILE_PIXELS) / wider) + off;
      return Math.min(ACROSS_COLOUR / wider - 1, Math.max(0, here));
    };
    const sum = [0, 0, 0, 0];
    for (let y = -wide; y <= wide; y += 1) {
      for (let x = -wide; x <= wide; x += 1) {
        const at = (pixel(down * side - row, y) * ACROSS_COLOUR) / wider + pixel(right * side - column, x);
        for (const part of [0, 1, 2, 3]) sum[part] = (sum[part] as number) + (tile[4 * at + part] as number);
      }
    }
    return sum.map((part) => part / (2 * wide + 1) ** 2);
  }
  throw new Error(`No sheet of level ${sheets[0]?.level} holds the place at ${lon}, ${lat}.`);
}

/** How bright a colour is, from 0 to 255. */
export const light = ([red = 0, green = 0, blue = 0]: readonly number[]) => (red + green + blue) / 3;
