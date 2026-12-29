import { type Evidence, evidenceFor } from './evidence.ts';
import { secondsBetween } from './lives.ts';
import { type Id, id } from './names.ts';
import type { Pair } from './places.ts';
import { andThen, type Given, inside, list, number, optional, type Reader, record, say } from './reading.ts';
import type { Terms } from './release.ts';
import { compareDates, type ExactDate } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { date, inOrder } from './time/life.ts';

/*
 * How warm and how wet a globe was, all over it and by date.
 *
 * It takes three numbers to say which plants can live at a place: how cold the coldest month is, how warm the warmest one
 * is, and how much rain falls in a year. A map of them is a grid of cells of the same width in degrees.
 *
 * It lies on the globe as the outlines of a map do: as the ground lies when its plate has turned by 0. So each piece of
 * land keeps its own cells, whichever way its plate goes.
 */
export interface Climate {
  /** The thing whose globe it is. */
  readonly of: Id;
  readonly maps: readonly ClimateMap[];
  readonly evidence: readonly Evidence[];
}

/** The climate at a date. Between two of them it goes evenly from one to the next, and beyond both ends it stays. */
export interface ClimateMap {
  readonly date?: DateWithDoubt;
  /** The mean of the coldest month and that of the warmest one, in degrees Celsius. */
  readonly coldest: Rows;
  readonly warmest: Rows;
  /** The rain and the snow of a year, in millimetres of water. */
  readonly rain: Rows;
}

/**
 * Rows from the north to the south, each from 180 degrees west to the east. Each number is that of the middle of its cell.
 * With one cell in a row, the climate goes by the latitude alone.
 */
export type Rows = readonly (readonly number[])[];

/** The climate of one place at one date. */
export interface ClimateHere {
  readonly coldest: number;
  readonly warmest: number;
  readonly rain: number;
}

const degrees = number('degrees Celsius, from -150 to 100', (is) => is >= -150 && is <= 100);
const millimetres = number('millimetres a year, 0 or more', (is) => is >= 0);
const rows = (cell: Reader<number>): Reader<Rows> => list(list(cell));

export function climate(terms: Terms): Reader<Climate> {
  const map = record<ClimateMap>({
    date: optional(date(terms)),
    coldest: rows(degrees),
    warmest: rows(degrees),
    rain: rows(millimetres),
  });
  return record<Climate>({
    of: { field: 'climate', reader: id },
    maps: inOrder(andThen(map, ofOneShape)),
    evidence: evidenceFor('maps'),
  });
}

/** Refuses a map whose three grids do not lie on the same cells, and one that is colder in summer than in winter. */
function ofOneShape(map: ClimateMap, given: Given): ClimateMap {
  const [down, across] = [map.coldest.length, map.coldest[0]?.length];
  for (const field of ['coldest', 'warmest', 'rain'] as const) {
    const grid = map[field];
    const other = grid.findIndex((row) => row.length !== across);
    if (grid.length !== down || other >= 0) {
      const at = inside(given, field, ...(other >= 0 ? [other] : []));
      say(at, `Every grid of a map has the same cells. The first one has ${down} rows of ${across}.`);
    }
  }
  for (const [row, cells] of map.coldest.entries()) {
    const warmest = map.warmest[row] as readonly number[];
    const at = cells.findIndex((cold, column) => cold > (warmest[column] as number));
    if (at < 0) continue;
    say(inside(given, 'coldest', row, at), 'Here the coldest month is warmer than the warmest one.');
  }
  return map;
}

/** The climate of a place on a date. The place is where that ground lies when its plate has turned by 0. */
export function climateAt({ maps }: Pick<Climate, 'maps'>, on: ExactDate, place: Pair): ClimateHere {
  const later = maps.findIndex(({ date }) => date !== undefined && compareDates(date.date, on) > 0);
  const [before, after] = [maps[later < 0 ? maps.length - 1 : Math.max(0, later - 1)], maps[later]];
  const one = climateOn(before as ClimateMap, place);
  if (!before?.date || !after?.date || before === after) return one;
  const other = climateOn(after, place);
  const gone = secondsBetween(before.date.date, on) / secondsBetween(before.date.date, after.date.date);
  const at = (field: keyof ClimateHere) => one[field] + gone * (other[field] - one[field]);
  return { coldest: at('coldest'), warmest: at('warmest'), rain: at('rain') };
}

/** The climate of a place on one map. */
export function climateOn({ coldest, warmest, rain }: ClimateMap, place: Pair): ClimateHere {
  return { coldest: readIn(coldest, place), warmest: readIn(warmest, place), rain: readIn(rain, place) };
}

/** A number of a grid at a place, going evenly from the middle of each cell to the next. The rows go round the globe. */
function readIn(rows: Rows, [longitude, latitude]: Pair): number {
  const across = (rows[0] as readonly number[]).length;
  const column = ((longitude + 180) / 360) * across - 0.5;
  const row = Math.min(rows.length - 1, Math.max(0, ((90 - latitude) / 180) * rows.length - 0.5));
  const [left, top] = [Math.floor(column), Math.min(rows.length - 1, Math.floor(row))];
  const [right, down] = [column - left, row - top];
  const inRow = (at: number) => {
    const cells = rows[Math.min(rows.length - 1, at)] as readonly number[];
    const cell = (place: number) => cells[((place % across) + across) % across] as number;
    return cell(left) + right * (cell(left + 1) - cell(left));
  };
  return inRow(top) + down * (inRow(top + 1) - inRow(top));
}
