import type { Calendar } from '../../contract/time/calendar.ts';
import {
  compareSpans,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Span,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { type ByFlow, isByFlow, type Pace, STILL } from '../../contract/time/pace.ts';

/* The steps in which time runs on the page: how much of the block's time goes by in a second of watching. */

/** What a pace is told in, the longest first, in nanoseconds. A month is a twelfth of a year. */
export function unitsOf(calendar: Calendar): readonly (readonly [unit: string, length: bigint])[] {
  const second = BigInt(NANOSECONDS_A_SECOND);
  const day = BigInt(SECONDS_A_DAY) * second;
  const year = toNanoseconds(yearsOf(calendar, 1));
  return [
    ['year', year],
    ['month', year / 12n],
    ['week', 7n * day],
    ['day', day],
    ['hour', 3600n * second],
    ['minute', 60n * second],
    ['second', second],
    ['millisecond', second / 1000n],
    ['microsecond', second / 1_000_000n],
    ['nanosecond', 1n],
  ];
}

/** So many years a second are offered beside one of each unit. */
const YEARS = [10, 100, 1000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000];

/** The paces that the page offers, from the fastest one back to the fastest one on. A nanosecond is the shortest there is. */
export function pacesOf(calendar: Calendar): readonly Pace[] {
  const units = unitsOf(calendar).map(([, length]) => spanOf(length));
  const on = [...units.reverse(), ...YEARS.map((count) => yearsOf(calendar, count))];
  return [...on.map((pace) => spanOf(-toNanoseconds(pace))).reverse(), STILL, ...on];
}

/** Whether time runs back at a pace. */
export function isBackward(pace: Pace | ByFlow): boolean {
  return isByFlow(pace) ? pace === 'flow back' : compareSpans(pace, STILL) < 0;
}

/**
 * The next pace that the page offers, faster or slower than the one that stands, and the same way. Nothing, where there
 * is none. While time stands still, `last` says which way it ran before.
 *
 * `since` is how long it is since the first instant. Only in the first day does anything happen in less than a second. So
 * later on the steps shorter than that are passed over, because there they would look like none.
 */
export function stepped(
  all: readonly Pace[],
  pace: Pace,
  to: 'faster' | 'slower',
  { last, since }: { readonly last: Pace | ByFlow; readonly since: Span },
): Pace | undefined {
  const paces = since.days < 1 ? all : all.filter((other) => !isShort(other));
  const isStill = compareSpans(pace, STILL) === 0;
  if (isStill && to === 'slower') return undefined;
  const isBack = isBackward(isStill ? last : pace);
  return isBack === (to === 'faster')
    ? paces.findLast((other) => compareSpans(other, pace) < 0)
    : paces.find((other) => compareSpans(other, pace) > 0);
}

function isShort(pace: Pace): boolean {
  const covered = toNanoseconds(pace);
  return covered !== 0n && covered < NANOSECONDS_A_SECOND && covered > -NANOSECONDS_A_SECOND;
}

function yearsOf(calendar: Calendar, count: number): Span {
  const { value, fault } = calendar.years(count);
  if (fault !== undefined) throw new Error(fault);
  return value;
}
