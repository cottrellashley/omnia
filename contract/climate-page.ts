import type { Checked } from './checked.ts';
import { type Climate, type ClimateHere, climateOn } from './climates.ts';
import { asDifferences, fromDifferences } from './grids.ts';
import type { Pair } from './places.ts';
import { compareDates, type ExactDate } from './time/dates.ts';
import { shareGone } from './time/notches.ts';

/*
 * The climate of a globe as a page holds it, and as the engine reads it.
 *
 * A recipe gives its maps on cells of any size. On a page all of them lie on one grid, whose cells are 5 degrees wide. So
 * a chip can hold them as the layers of one small picture. Between the middles of the cells, and between the dates of two
 * maps, both the chip and the brain go evenly from one number to the next. So the ground close by follows from the same
 * climate as the colour of the land from afar.
 */

/** How many cells a map has from the north to the south, and in a row round the globe. */
export const CELLS_DOWN = 36;
export const CELLS_ACROSS = 72;

/** The bytes that a cell takes, and those that a whole map does. */
export const BYTES_A_CELL = 4;
export const BYTES_A_MAP = CELLS_DOWN * CELLS_ACROSS * BYTES_A_CELL;

/** The byte 0 stands for so many degrees Celsius, and each more for one degree more. */
export const COLDEST_TOLD = -150;

export interface ClimateHeld {
  /** The date of each map, in order. The first may have none, and then it holds up to the date of the second. */
  readonly dates: readonly (ExactDate | undefined)[];
  /**
   * The cells of one map after another, in rows from the north to the south, each from 180 degrees west to the east. The
   * first byte of a cell says how cold its coldest month is, and the second how warm its warmest one. The other two are the
   * rain of a year in millimetres, the higher one first. Each byte may be taken evenly from one cell to the next by itself.
   */
  readonly cells: Uint8Array<ArrayBuffer>;
}

/** The cells of each map by themselves, as they go to a chip. */
export function mapsOf({ dates, cells }: ClimateHeld): readonly Uint8Array<ArrayBuffer>[] {
  return dates.map((_, map) => cells.subarray(map * BYTES_A_MAP, (map + 1) * BYTES_A_MAP));
}

/** The two maps that a date lies between, by their places, and how far it has gone from the first to the second. */
export interface MapsAt {
  readonly before: number;
  readonly after: number;
  readonly gone: number;
}

/** Puts the maps of a recipe on the grid. */
export function onGrid({ maps }: Pick<Climate, 'maps'>): ClimateHeld {
  const cells = new Uint8Array(maps.length * BYTES_A_MAP);
  let at = 0;
  for (const map of maps) {
    for (let row = 0; row < CELLS_DOWN; row += 1) {
      for (let column = 0; column < CELLS_ACROSS; column += 1) {
        const { coldest, warmest, rain } = climateOn(map, middleOf(row, column));
        const told = rainOf(byteOf(rain));
        cells.set(
          [asByte(coldest - COLDEST_TOLD), asByte(warmest - COLDEST_TOLD), told >> 8, told & 255],
          at,
        );
        at += BYTES_A_CELL;
      }
    }
  }
  return { dates: maps.map(({ date }) => date?.date), cells };
}

function middleOf(row: number, column: number): Pair {
  return [((column + 0.5) / CELLS_ACROSS) * 360 - 180, 90 - ((row + 0.5) / CELLS_DOWN) * 180];
}

function asByte(number: number): number {
  return Math.min(255, Math.max(0, Math.round(number)));
}

/**
 * The rain takes one byte on a page, and its steps grow with it: 3 mm where 20 mm fall in a year, and 30 mm where 2,000 do.
 * More than 8,128 mm counts as that much.
 */
function byteOf(rain: number): number {
  return asByte(Math.sqrt(8 * rain));
}

function rainOf(byte: number): number {
  return Math.round((byte * byte) / 8);
}

/** What the list of a page says of one map. */
export interface ClimateMapOnPage {
  readonly date?: ExactDate;
}

/** The list of a page, and what follows it: for each map a grid of the coldest months, one of the warmest and one of the rain. */
export function asPage({ dates, cells }: ClimateHeld): {
  readonly list: readonly ClimateMapOnPage[];
  readonly grids: Uint8Array<ArrayBuffer>;
} {
  const each = CELLS_DOWN * CELLS_ACROSS;
  const grids = new Uint8Array((cells.length / BYTES_A_CELL) * GRIDS_A_MAP);
  for (let cell = 0; cell < cells.length / BYTES_A_CELL; cell += 1) {
    const [map, at] = [Math.floor(cell / each), cell % each];
    const [coldest = 0, warmest = 0, high = 0, low = 0] = cells.subarray(cell * BYTES_A_CELL);
    const from = map * GRIDS_A_MAP * each + at;
    grids[from] = coldest;
    grids[from + each] = warmest;
    grids[from + 2 * each] = byteOf(high * 256 + low);
  }
  return {
    list: dates.map((date) => ({ ...(date && { date }) })),
    grids: asDifferences(grids, CELLS_ACROSS),
  };
}

const GRIDS_A_MAP = 3;

/** Reads what `asPage` has written. */
export function fromPage(list: readonly ClimateMapOnPage[], written: Uint8Array): Checked<ClimateHeld> {
  const each = CELLS_DOWN * CELLS_ACROSS;
  if (written.length !== list.length * GRIDS_A_MAP * each) {
    const fault = `This page should hold ${list.length} maps of ${GRIDS_A_MAP * each} bytes, and it holds ${written.length} bytes.`;
    return { fault };
  }
  const grids = fromDifferences(written, CELLS_ACROSS);
  const cells = new Uint8Array(list.length * BYTES_A_MAP);
  for (let cell = 0; cell < list.length * each; cell += 1) {
    const from = Math.floor(cell / each) * GRIDS_A_MAP * each + (cell % each);
    const [at, rain] = [cell * BYTES_A_CELL, rainOf(grids[from + 2 * each] as number)];
    cells[at] = grids[from] as number;
    cells[at + 1] = grids[from + each] as number;
    cells[at + 2] = rain >> 8;
    cells[at + 3] = rain & 255;
  }
  return { value: { dates: list.map(({ date }) => date), cells } };
}

/** The maps that a date lies between. Before the first and after the last there is only one, which stands for both. */
export function mapsAt({ dates }: Pick<ClimateHeld, 'dates'>, on: ExactDate): MapsAt {
  const isLater = (date: ExactDate | undefined) => date !== undefined && compareDates(date, on) > 0;
  const next = dates.findIndex(isLater);
  const before = next < 0 ? dates.length - 1 : Math.max(0, next - 1);
  const [from, to] = [dates[before], dates[next]];
  // Out of a map without a date there is no way to go over, because nobody knows how long it takes.
  if (next === before || !from || !to) return { before, after: before, gone: 0 };
  return { before, after: next, gone: shareGone(from, to, on) };
}

/**
 * The climate of a place, between two maps. The place is where the ground lies when its plate has turned by 0, as in the
 * outlines of a map. Whoever asks for many places on one date finds the maps once.
 */
export function climateBetween(
  { cells }: Pick<ClimateHeld, 'cells'>,
  { before, after, gone }: MapsAt,
  [longitude, latitude]: Pair,
): ClimateHere {
  const column = ((longitude + 180) / 360) * CELLS_ACROSS - 0.5;
  const row = Math.min(CELLS_DOWN - 1, Math.max(0, ((90 - latitude) / 180) * CELLS_DOWN - 0.5));
  const left = Math.floor(column);
  const top = Math.floor(row);
  let coldest = COLDEST_TOLD;
  let warmest = COLDEST_TOLD;
  let rain = 0;
  // The four cells round the place, in the one map and in the other.
  for (let corner = 0; corner < 8; corner += 1) {
    const right = corner & 1;
    const down = (corner >> 1) & 1;
    const later = corner >> 2;
    const share = part(right, column - left) * part(down, row - top) * part(later, gone);
    if (share === 0) continue;
    const map = later ? after : before;
    const across = (((left + right) % CELLS_ACROSS) + CELLS_ACROSS) % CELLS_ACROSS;
    const at = map * BYTES_A_MAP + ((top + down) * CELLS_ACROSS + across) * BYTES_A_CELL;
    coldest += share * (cells[at] as number);
    warmest += share * (cells[at + 1] as number);
    rain += share * ((cells[at + 2] as number) * 256 + (cells[at + 3] as number));
  }
  return { coldest, warmest, rain };
}

/** How much of a number between two others belongs to the further one, or to the nearer. */
function part(isFurther: number, gone: number): number {
  return isFurther ? gone : 1 - gone;
}

/** The climate of a place on a date. */
export function climateHeldAt(held: ClimateHeld, on: ExactDate, place: Pair): ClimateHere {
  return climateBetween(held, mapsAt(held, on), place);
}
