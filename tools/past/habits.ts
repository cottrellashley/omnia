import {
  andThen,
  eachNamed,
  inside,
  list,
  number,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
  text,
} from '../../contract/reading.ts';
import { amount, type Known, known, type Span, span, year } from './facts.ts';

/*
 * A way of building: what people built in one part of the world, when, and how long it lasted.
 *
 * It is a file of plain numbers and words, so somebody who knows old houses can write one, and needs no engineer. It names
 * no place. A town in another part of the world has another file.
 */

/** One sort of house. */
export interface House {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  /** How usual it was in the middle of a town, and at its edge. */
  readonly centre: number;
  readonly edge: number;
  /** Whether its walls touch those of its neighbours. Then it is as wide as its plot. */
  readonly side: 'wall to wall' | 'free';
  /** On how many plots side by side a builder built at once: a row wall to wall, or one house in the middle of them. */
  readonly together: Span;
  readonly width: Span;
  readonly depth: Span;
  readonly floors: Span;
  /** From one floor to the next, in metres. */
  readonly floor: number;
  readonly roof: 'flat' | 'gabled' | 'hipped';
  /** Which side of a sloping roof looks at the street. */
  readonly gable: 'to the street' | 'along the street';
  /** After how many years half of them are gone, at the edge of a town. */
  readonly half: number;
  /** Its colours and its materials, for whoever draws it. The rules here pass over them. */
  readonly looks?: Readonly<Record<string, unknown>>;
}

export interface Habits {
  readonly name: string;
  /** Hectares that a thousand people lived on in the towns of 1800. */
  readonly room: number;
  /** A plot is so wide, at first so deep, and grows backward until it meets another, up to the deepest. */
  readonly plot: { readonly width: number; readonly depth: number; readonly deepest: number };
  readonly houses: readonly House[];
  /** Of what still stands, by its height in metres, how much out of a hundred had been put up by which year. */
  readonly stands: readonly { readonly upTo: number; readonly built: Known }[];
  /** From a year on, after how many years half of the plots that the town had reached had their first house. */
  readonly wait: Known;
  /** At the edge of a town a plot waits so many times as long as in its middle. */
  readonly edgeWaits: number;
  /** Which share of all houses makes room for others in a year. It tells whether a building is the first on its ground. */
  readonly renewed: number;
  /** In the middle of a town a house lasts this share of what it does at the edge. */
  readonly centreLasts: number;
  /** Hectares of field for each head, as long as a town lives off the land round it. */
  readonly fields: number;
  /** One farm for so many metres each way. */
  readonly farms: { readonly apart: number; readonly house: string; readonly barn: string };
  /** The first year of the motorways. */
  readonly motorways: number;
  /** Every house that was built after this year and is not on the map of today is left out. */
  readonly last: number;
  /** What still stands and is older than this is known by its name. */
  readonly oldest: number;
  /** When small blocks were thrown together into large ones. */
  readonly superblocks: Span;
  /** From a year on, how far apart piers were built, how long and how wide, and how many had a shed. */
  readonly piers: readonly (readonly [
    year: number,
    apart: number,
    long: number,
    wide: number,
    sheds: number,
  ])[];
  /** How far the middle of the largest town reaches, in metres. */
  readonly centre: number;
}

const above = number('a number above 0', (value) => value > 0);
/** Each row of a table of numbers has so many. */
function rows<Row extends readonly number[]>(
  names: Row extends readonly unknown[] ? readonly string[] : never,
): Reader<readonly Row[]> {
  return list((given) => {
    const { value } = given;
    const isRow =
      Array.isArray(value) && value.length === names.length && value.every((one) => Number.isFinite(one));
    return isRow
      ? (value as unknown as Row)
      : refuse(given, `Give ${names.length} numbers: ${names.join(', ')}.`);
  });
}

const house = record<House>({
  name: text,
  from: year,
  to: year,
  centre: amount,
  edge: amount,
  side: oneOf('wall to wall', 'free'),
  together: span,
  width: span,
  depth: span,
  floors: span,
  floor: above,
  roof: oneOf('flat', 'gabled', 'hipped'),
  gable: oneOf('to the street', 'along the street'),
  half: above,
  looks: optional((given) => {
    const { value } = given;
    const isRecord = typeof value === 'object' && value !== null && !Array.isArray(value);
    return isRecord ? (value as Readonly<Record<string, unknown>>) : refuse(given, 'Give a record.');
  }),
});

/** Reads a way of building. */
export const habits: Reader<Habits> = andThen(
  record<Habits>({
    name: text,
    room: above,
    plot: record<Habits['plot']>({ width: above, depth: above, deepest: above }),
    houses: eachNamed(house),
    stands: list(record<Habits['stands'][number]>({ upTo: above, built: known })),
    wait: known,
    edgeWaits: above,
    renewed: above,
    centreLasts: above,
    fields: amount,
    farms: record<Habits['farms']>({ apart: above, house: text, barn: text }),
    motorways: year,
    last: year,
    oldest: year,
    superblocks: span,
    piers: rows<Habits['piers'][number]>([
      'the year',
      'how far apart',
      'how long',
      'how wide',
      'how many of them had a shed',
    ]),
    centre: above,
  }),
  (told, given) => {
    const names = told.houses.map(({ name }) => name);
    for (const part of ['house', 'barn'] as const) {
      if (names.includes(told.farms[part])) continue;
      return say(
        inside(given, 'farms', part),
        `No house is called "${told.farms[part]}". The houses are ${names.join(', ')}.`,
      );
    }
    return told;
  },
);
