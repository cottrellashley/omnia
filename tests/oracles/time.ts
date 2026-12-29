import type { ExactDate, Span } from '../../contract/time/dates.ts';

/** The nanoseconds of a day. */
const DAY = 86_400_000_000_000n;

/** How many of the finest steps of time make a nanosecond. Such a step is 10^-54 of a second. */
export const FINEST = 10n ** 45n;

/**
 * A date or a span as one whole number of nanoseconds, however large. Every sum on it is plain arithmetic. What is told more
 * finely than that has no such number.
 */
export function inOne(time: ExactDate | Span): bigint {
  if (time.finer !== undefined) throw new RangeError(`This is no whole nanosecond: ${JSON.stringify(time)}`);
  return BigInt('day' in time ? time.day : time.days) * DAY + BigInt(time.nanoseconds);
}

/** Any date or span as one whole number of the finest steps of time. */
export function inFinest(time: ExactDate | Span): bigint {
  const { finer, ...whole } = time;
  if (finer === undefined) return inOne(time) * FINEST;
  return inOne(whole) * FINEST + BigInt(finer.padEnd(45, '0'));
}

/** Whether a date comes before another one. The day counts first, then its nanoseconds, and last what is finer. */
export function isBefore(a: ExactDate, b: ExactDate): boolean {
  if (a.day !== b.day) return a.day < b.day;
  if (a.nanoseconds !== b.nanoseconds) return a.nanoseconds < b.nanoseconds;
  return inFinest(a) < inFinest(b);
}

/** The date of a number of the finest steps. */
export function dateInFinest(steps: bigint): ExactDate {
  const rest = ((steps % FINEST) + FINEST) % FINEST;
  const date = dateIn((steps - rest) / FINEST);
  // With a 1 in front, no digit is lost at the start.
  return rest === 0n
    ? date
    : {
        ...date,
        finer: String(FINEST + rest)
          .slice(1)
          .replace(/0+$/, ''),
      };
}

/**
 * What an exact sum of time is told as, in the finest steps. It is rounded down: to the nanosecond where it lasts for a
 * thousandth of a second or longer, and else to the finest step.
 */
export function toldIn(over: bigint, under = 1n): bigint {
  const steps = down(over, under);
  return isLong(steps) ? down(steps, FINEST) * FINEST : steps;
}

/**
 * To where a date has gone on in some time, all in the finest steps. From a thousandth of a second on it does without what
 * is finer than a nanosecond.
 */
export function wentOn(from: bigint, by: bigint): bigint {
  return isLong(by) ? down(from + by, FINEST) * FINEST : from + by;
}

/** Whether something lasts for a thousandth of a second or longer, whichever way it goes. */
function isLong(steps: bigint): boolean {
  return (steps < 0n ? -steps : steps) >= 1_000_000n * FINEST;
}

/** One number by another that is more than 0, rounded down. */
function down(number: bigint, by: bigint): bigint {
  return (number - (((number % by) + by) % by)) / by;
}

/** The date of such a number. */
export function dateIn(time: bigint): ExactDate {
  const nanoseconds = ((time % DAY) + DAY) % DAY;
  return { day: Number((time - nanoseconds) / DAY), nanoseconds: Number(nanoseconds) };
}

/** Every day of some years of the Gregorian calendar, in order and one at a time, as year, month and day. */
export function* everyDay(firstYear: number, lastYear: number): Generator<[number, number, number]> {
  for (let year = firstYear; year <= lastYear; year += 1) {
    const isLeap = year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
    const lengths = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    for (const [month, length] of lengths.entries()) {
      for (let day = 1; day <= length; day += 1) yield [year, month + 1, day];
    }
  }
}
