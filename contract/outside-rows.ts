import type { RootEntry, ThingEntry } from './directory.ts';
import { Once } from './once.ts';
import type { MapOutside, Outside, PlateLies } from './outside.ts';
import type { ExactDate } from './time/dates.ts';

/*
 * How the root of the directory and the pages of its things write the outsides that they hold.
 *
 * The page of a thing holds every outside on the way to it, so the page of a moon holds the globe that it goes round as
 * well. The plates of a globe turn on hundreds of dates, and most of them on the same ones. So each turn is a row of four
 * numbers. The dates stand once, and a row says which of them it means.
 */

/** An outside, as the file of a page of the directory holds it. */
export interface OutsideInRows extends Omit<Outside, 'maps'> {
  readonly maps: readonly MapInRows[];
}

export interface MapInRows extends Omit<MapOutside, 'plates'> {
  readonly plates: PlatesInRows;
}

export interface PlatesInRows {
  /** The dates that the rows speak of, each once. */
  readonly dates: readonly ExactDate[];
  readonly plates: readonly { readonly name: string; readonly turns: readonly TurnRow[] }[];
}

/** How a plate lies at one of its dates. */
export type TurnRow = readonly [
  /** The place of its date among `dates`. */
  date: number,
  east: number,
  north: number,
  by: number,
];

export type ThingInRows = { readonly [Which in keyof ThingEntry]: readonly OutsideInRows[] };
export type RootInRows = Omit<RootEntry, 'first'> & { readonly first: ThingInRows };

/** Writes the entry of a thing. */
export function thingAsRows({ way, standIns }: ThingEntry): ThingInRows {
  return { way: way.map(outsideAsRows), standIns: standIns.map(outsideAsRows) };
}

/** Reads the entry of a thing. */
export function thingFromRows({ way, standIns }: ThingInRows): ThingEntry {
  return { way: way.map(outsideFromRows), standIns: standIns.map(outsideFromRows) };
}

/** Writes the entry in the root, which holds that of the thing of the first view. */
export function rootAsRows({ first, ...rest }: RootEntry): RootInRows {
  return { ...rest, first: thingAsRows(first) };
}

export function rootFromRows({ first, ...rest }: RootInRows): RootEntry {
  return { ...rest, first: thingFromRows(first) };
}

function outsideAsRows(outside: Outside): OutsideInRows {
  return { ...outside, maps: outside.maps.map((map) => ({ ...map, plates: platesAsRows(map) })) };
}

function outsideFromRows(outside: OutsideInRows): Outside {
  return { ...outside, maps: outside.maps.map((map) => ({ ...map, plates: platesFromRows(map.plates) })) };
}

function platesAsRows({ plates }: MapOutside): PlatesInRows {
  const dates = new Once<ExactDate>();
  const rows = plates.map(({ name, turns }) => {
    return { name, turns: turns.map(({ date, pole, by }): TurnRow => [dates.placeOf(date), ...pole, by]) };
  });
  return { dates: dates.values, plates: rows };
}

/** Turns that speak of one date share it. */
function platesFromRows({ dates, plates }: PlatesInRows): MapOutside['plates'] {
  return plates.map(({ name, turns }) => {
    const lies = turns.map(([date, east, north, by]): PlateLies => {
      return { date: dates[date] as ExactDate, pole: [east, north], by };
    });
    return { name, turns: lies };
  });
}
