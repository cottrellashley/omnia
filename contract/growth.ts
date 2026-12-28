import { metres } from './places.ts';
import { exponential, logarithmPast1 } from './powers.ts';
import {
  andThen,
  type Given,
  inside,
  list,
  oneOf,
  optional,
  type Reader,
  record,
  refuse,
  say,
  under,
} from './reading.ts';
import { compareDates, type ExactDate, inNanoseconds, spanBetween } from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import type { Dating } from './time/life.ts';
import { notchAt } from './time/notches.ts';
import { dateOf, eachIsLater, eachSaysWhen, type When, whenIn } from './time/when.ts';

/** How large something is on each date of its life. */
export interface Growth {
  /** How it goes from each size to the next. What has one size for its whole life leaves this out. */
  readonly grows?: Grows;
  /** In order of date. It has the first of them before that date as well, and it keeps the last. */
  readonly sizes: readonly Size[];
}

/**
 * `evenly` goes from one size to the next at one speed. `with its age` multiplies the size by the same number each time
 * that the age of the thing doubles. `in steps` keeps each size until the date of the next.
 */
export type Grows = 'evenly' | 'with its age' | 'in steps';

/** So many metres from the middle, on one date. A first size without a date is the one that something starts with. */
export interface Size {
  readonly date?: DateWithDoubt;
  readonly metres: number;
}

const grows = oneOf<Grows>('evenly', 'with its age', 'in steps');

/** The same as a recipe gives it. A size may say how long after the start of the thing it comes. */
export interface GrowthInRecipe {
  readonly grows?: Grows;
  readonly sizes: readonly (When & { readonly metres: number })[];
}

/** Reads one size for a whole life, or two sizes and more by date, with the way from each of them to the next. */
export function growthInRecipe(dating: Dating): Reader<GrowthInRecipe> {
  const size = record<GrowthInRecipe['sizes'][number]>({ ...whenIn(dating), metres });
  const byDate = record<GrowthInRecipe>({
    grows: optional(grows),
    sizes: andThen(list(size), eachSaysWhen),
  });
  return (given) => {
    if (typeof given.value === 'object') return byDate(given);
    if (typeof given.value === 'number') return { sizes: [{ metres: metres(given) }] };
    return refuse(given, 'Give metres, more than 0, or a record with "grows" and "sizes".');
  };
}

/** How a thing with this start grows, as its recipe gives it. */
export function growthOf(start: DateWithDoubt, { grows, sizes }: GrowthInRecipe, given: Given): Growth {
  const dated = sizes.map(({ metres, ...when }): Size => {
    const date = dateOf(when, start);
    return { ...(date && { date }), metres };
  });
  const inOrder = eachIsLater(dated, start, under(given, 'sizes'));
  // What is written as one number is one size for the whole life.
  if (typeof given.value !== 'object') return { sizes: inOrder };
  return eachCounts({ ...(grows && { grows }), sizes: inOrder }, given);
}

/** Refuses a size that says nothing beside the others. */
function eachCounts({ sizes }: Growth, given: Given): Growth {
  const [first, second] = sizes;
  if (first && !second) {
    const said = `With one size nothing grows. Give ${first.metres} by itself, and no list.`;
    say(under(given, 'sizes'), said);
  }
  const growth: Growth = { grows: grows(under(given, 'grows')), sizes };
  if (growth.grows === 'with its age' && !first?.date) {
    const said =
      'At its start a thing has no age, so what grows with its age has no size there to grow from. Say in "after" how long after the start it had this size.';
    say(inside(given, 'sizes', 0), said);
  }
  const idle = sizes.findIndex((_, at) => isIdle(growth, at));
  if (idle < 0) return growth;
  return say(inside(given, 'sizes', idle), 'Nothing changes with this size. Correct it, or leave it out.');
}

/** Whether something would be as large on every date without one of its sizes. */
function isIdle({ grows, sizes }: Growth, at: number): boolean {
  const own = sizes[at]?.metres;
  const [before = own, next = own] = [sizes[at - 1]?.metres, sizes[at + 1]?.metres];
  return own === before && (grows === 'in steps' ? at > 0 : own === next);
}

/** The largest of the sizes that a recipe gives. */
export function largestOf({ sizes }: Growth): number {
  return Math.max(...sizes.map(({ metres }) => metres));
}

/** How large something is at a date, where its life starts at another. */
export function reachAt({ grows, sizes }: Growth, start: ExactDate, date: ExactDate): number {
  const dates = sizes.map((size) => size.date?.date ?? start);
  const at = Math.max(0, notchAt(dates, date));
  const [{ metres }, next] = [sizes[at], sizes[at + 1]] as [Size, Size?];
  const [from, to] = [dates[at], dates[at + 1]] as [ExactDate, ExactDate?];
  if (!next || !to || grows === 'in steps' || compareDates(date, from) <= 0) return metres;
  const isEven = grows === 'evenly';
  const [gone, left] = [timeBetween(from, date), timeBetween(date, to)];
  const [since, until] = isEven ? [gone, left] : byAge(timeBetween(start, from), gone, left);
  // The way is counted from the smaller size up. So that one keeps its digits, however much larger the other is.
  const [small, large, up] =
    metres < next.metres ? [metres, next.metres, since] : [next.metres, metres, until];
  const share = up / (since + until);
  const size = isEven
    ? small + share * (large - small)
    : small * exponential(share * logarithmPast1((large - small) / small));
  return Math.min(large, size);
}

/** The nanoseconds from one date to a later one. They are counted exactly, and rounded once. */
function timeBetween(from: ExactDate, to: ExactDate): number {
  return inNanoseconds(spanBetween(from, to));
}

/** How often an age doubles in the time that has gone since then, and in the time that is left after that. */
function byAge(age: number, gone: number, left: number): readonly [since: number, until: number] {
  return [logarithmPast1(gone / age), logarithmPast1(left / (age + gone))];
}
