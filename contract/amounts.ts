import { andThen, inside, list, number, oneForm, optional, type Reader, record, say } from './reading.ts';
import { addSpan, compareDates, type ExactDate, type Span, spanOf, toNanoseconds } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { type Dating, date, duration, inOrder } from './time/life.ts';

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

const metres = number('a height in metres, from -1000 to 1000', (metres) => Math.abs(metres) <= 1000);

/**
 * Many numbers in even steps of time. The first is the one at the date, and each of the others is the one so much later than
 * the one before it. The climate of a million years is known in this way, and a date for each number would take most of the
 * room.
 */
export interface InSteps {
  readonly date: DateWithDoubt;
  readonly every: Span;
}

/** A share by date. Many of them may stand together in even steps. */
export type SharesOverTime = readonly (ShareByDate | (InSteps & { readonly shares: readonly number[] }))[];

export function sharesOverTime(dating: Dating): Reader<SharesOverTime> {
  const one = record<ShareByDate>({ date: optional(date(dating)), share });
  const many = record({ date: date(dating), every: duration(dating), shares: list(share, 2) });
  const keys = inOrder(oneForm<SharesOverTime[number]>({ every: many, share: one }));
  return overTime('share', keys, sharesIn, dating);
}

export function sharesIn(key: SharesOverTime[number]): readonly number[] {
  return 'shares' in key ? key.shares : [key.share];
}

/** How high something stands by date. Many heights may stand together in even steps. */
export type HeightsOverTime = readonly (HeightByDate | (InSteps & { readonly heights: readonly number[] }))[];

export function heightsOverTime(dating: Dating): Reader<HeightsOverTime> {
  const one = record<HeightByDate>({ date: optional(date(dating)), metres });
  const many = record({ date: date(dating), every: duration(dating), heights: list(metres, 2) });
  const keys = inOrder(oneForm<HeightsOverTime[number]>({ every: many, metres: one }));
  return overTime('height', keys, heightsIn, dating);
}

export function heightsIn(key: HeightsOverTime[number]): readonly number[] {
  return 'heights' in key ? key.heights : [key.metres];
}

/** The date of the last of so many numbers that stand in even steps. */
export function endOfSteps({ date, every }: InSteps, count: number): ExactDate {
  return addSpan(date.date, spanOf(toNanoseconds(every) * BigInt(count - 1)));
}

/** Refuses a list that never changes, and numbers in even steps that go on for longer than they may. */
function overTime<Key extends { readonly date?: DateWithDoubt } | InSteps>(
  what: string,
  keys: Reader<readonly Key[]>,
  numbersIn: (key: Key) => readonly number[],
  { calendar, present }: Dating,
): Reader<readonly Key[]> {
  return andThen(changingIn(what, keys, numbersIn), (keys, given) => {
    for (const [at, key] of keys.entries()) {
      if (!('every' in key)) continue;
      const count = numbersIn(key).length;
      const last = endOfSteps(key, count);
      const until = `The last of these ${count} ${what}s would be the one of ${calendar.inWords(last)}`;
      const next = keys[at + 1]?.date;
      if (next && compareDates(last, next.date) >= 0) {
        say(inside(given, at), `${until}, and the next in the list begins no later than that.`);
      }
      if (present && compareDates(last, present) > 0) {
        say(inside(given, at), `${until}, and that is later than the present of the release.`);
      }
    }
    return keys;
  });
}

function changing<Key>(
  what: string,
  keys: Reader<readonly Key[]>,
  toldIn: (key: Key) => number,
): Reader<readonly Key[]> {
  return changingIn(what, keys, (key) => [toldIn(key)]);
}

/** Refuses a list by date that never changes, and an entry in it that says nothing new. */
function changingIn<Key>(
  what: string,
  keys: Reader<readonly Key[]>,
  numbersIn: (key: Key) => readonly number[],
): Reader<readonly Key[]> {
  return andThen(keys, (keys, given) => {
    const values = keys.map(numbersIn);
    if (values.flat().length < 2) {
      return say(
        given,
        `One ${what} alone never changes. Give two or more, each with its date, or leave this out.`,
      );
    }
    const idle = values.findIndex((own, at) => {
      const value = own[0] as number;
      if (own.some((other) => other !== value)) return false;
      return values[at - 1]?.at(-1) === value && (values[at + 1]?.[0] ?? value) === value;
    });
    if (idle < 0) return keys;
    return say(inside(given, idle), `The ${what} is the same before this and after it. Take this out.`);
  });
}

function isMoreThanNothing(amount: number): boolean {
  return amount > 0;
}
