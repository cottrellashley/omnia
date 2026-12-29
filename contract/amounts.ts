import { andThen, inside, number, optional, type Reader, record, say } from './reading.ts';
import type { DateWithDoubt } from './time/given.ts';
import { type Dating, date, inOrder } from './time/life.ts';

export const watts = number('a number of watts, more than 0', isMoreThanNothing);
export const kelvin = number('a number of kelvin, more than 0', isMoreThanNothing);

/** The two ends that a great many amounts lie between. */
export interface Range {
  readonly least: number;
  readonly most: number;
}

export function range(amount: Reader<number>): Reader<Range> {
  return andThen(record<Range>({ least: amount, most: amount }), (range, given) => {
    if (range.least <= range.most) return range;
    return say(given, 'The least of these is more than the most. Give the two the other way round.');
  });
}

/** A share of a whole, from none of it to all of it. */
export const share = number('a share, from 0 to 1', (share) => share >= 0 && share <= 1);

/**
 * A share from a date on. It goes evenly from each of them to the next. Before the first it is as the first, and after
 * the last it stays as the last.
 */
export interface ShareByDate {
  readonly date?: DateWithDoubt;
  readonly share: number;
}

export function sharesByDate(dating: Dating): Reader<readonly ShareByDate[]> {
  const keys = inOrder(record<ShareByDate>({ date: optional(date(dating)), share }));
  return changing('share', keys, ({ share }) => share);
}

/** How high something stands, in metres over where it stands in the present, from a date on. It goes as a share does. */
export interface HeightByDate {
  readonly date?: DateWithDoubt;
  readonly metres: number;
}

export function heightsByDate(dating: Dating): Reader<readonly HeightByDate[]> {
  const metres = number('a height in metres, from -1000 to 1000', (metres) => Math.abs(metres) <= 1000);
  const keys = inOrder(record<HeightByDate>({ date: optional(date(dating)), metres }));
  return changing('height', keys, ({ metres }) => metres);
}

/** Refuses a list by date that never changes, and an entry in it that says nothing new. */
function changing<Key>(
  what: string,
  keys: Reader<readonly Key[]>,
  toldIn: (key: Key) => number,
): Reader<readonly Key[]> {
  return andThen(keys, (keys, given) => {
    if (keys.length < 2) {
      return say(
        given,
        `One ${what} alone never changes. Give two or more, each with its date, or leave this out.`,
      );
    }
    const values = keys.map(toldIn);
    const idle = values.findIndex((value, at) => {
      return values[at - 1] === value && (values[at + 1] ?? value) === value;
    });
    if (idle < 0) return keys;
    return say(inside(given, idle), `The ${what} is the same before this and after it. Take this out.`);
  });
}

function isMoreThanNothing(amount: number): boolean {
  return amount > 0;
}
