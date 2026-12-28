import type { ExactDate, Span } from '../../contract/time/dates.ts';

/** A date or a span as one whole number of nanoseconds, however large. Every sum on it is plain arithmetic. */
export function inOne(time: ExactDate | Span): bigint {
  return BigInt('day' in time ? time.day : time.days) * 86_400_000_000_000n + BigInt(time.nanoseconds);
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
