import { type Checked, shown, withCommas } from '../checked.ts';

/**
 * An exact instant: a day, and the nanoseconds since the start of that day. Where day 0 falls is data of a release.
 *
 * Both are whole numbers, and exact in a plain JavaScript number for a thousand times the age of the universe. No date
 * is ever held as one decimal number, because near that age such a number steps over a minute at a time.
 */
export interface ExactDate {
  readonly day: number;
  readonly nanoseconds: number;
}

/** A length of time. One that runs back has fewer than 0 days, and its nanoseconds still count forward. */
export interface Span {
  readonly days: number;
  readonly nanoseconds: number;
}

/** A stretch of the main line. Its start belongs to it. Its end is the first instant after it. */
export interface Stretch {
  readonly from: ExactDate;
  readonly to: ExactDate;
}

export const NANOSECONDS_A_SECOND = 1_000_000_000;

/** A day is exactly this long. It is a count, so no second is ever added to one. */
export const SECONDS_A_DAY = 86_400;

const NANOSECONDS_A_DAY = SECONDS_A_DAY * NANOSECONDS_A_SECOND;

/** Less than 0 where the first date is the earlier one, and 0 where they are the same. */
export function compareDates(a: ExactDate, b: ExactDate): number {
  return a.day - b.day || a.nanoseconds - b.nanoseconds;
}

/** Less than 0 where the first span is the shorter one, and 0 where they are the same. */
export function compareSpans(a: Span, b: Span): number {
  return a.days - b.days || a.nanoseconds - b.nanoseconds;
}

/** Whether a date lies in a stretch. Where one thing ends as another begins, one of the two is there, and never both. */
export function isDuring(date: ExactDate, { from, to }: Stretch): boolean {
  return compareDates(from, date) <= 0 && compareDates(date, to) < 0;
}

/** The time from one date to another. */
export function spanBetween(from: ExactDate, to: ExactDate): Span {
  const [days, nanoseconds] = carried(to.day - from.day, to.nanoseconds - from.nanoseconds);
  return { days, nanoseconds };
}

/** The date that lies a span after another, or before it where the span runs back. */
export function addSpan(date: ExactDate, span: Span): ExactDate {
  const [day, nanoseconds] = carried(date.day + span.days, date.nanoseconds + span.nanoseconds);
  return { day, nanoseconds };
}

/** Moves whole days out of the nanoseconds, so that each date and each span is written in one way only. */
function carried(days: number, nanoseconds: number): [number, number] {
  const rest = ((nanoseconds % NANOSECONDS_A_DAY) + NANOSECONDS_A_DAY) % NANOSECONDS_A_DAY;
  const whole = days + (nanoseconds - rest) / NANOSECONDS_A_DAY;
  if (!Number.isSafeInteger(whole)) throw new RangeError('This date is too far from day 0 to be exact.');
  return [whole, rest];
}

/** A span in seconds, as one number. It is rounded, so nothing that has to be exact rests on it. */
export function inSeconds({ days, nanoseconds }: Span): number {
  return days * SECONDS_A_DAY + nanoseconds / NANOSECONDS_A_SECOND;
}

/** A span as one whole number, of any size. */
export function toNanoseconds(span: Span): bigint {
  return BigInt(span.days) * BigInt(NANOSECONDS_A_DAY) + BigInt(span.nanoseconds);
}

/**
 * The span of so many nanoseconds, as a fraction. Where it does not fall on a whole nanosecond it is rounded down, to
 * the start of the one that it falls in. That is the one rule of rounding for all exact time.
 */
export function spanOf(nanoseconds: bigint, dividedBy = 1n): Span {
  const whole = floor(nanoseconds, dividedBy);
  const days = floor(whole, BigInt(NANOSECONDS_A_DAY));
  const [carriedDays, rest] = carried(Number(days), Number(whole - days * BigInt(NANOSECONDS_A_DAY)));
  return { days: carriedDays, nanoseconds: rest };
}

function floor(number: bigint, by: bigint): bigint {
  const whole = number / by;
  return whole * by > number ? whole - 1n : whole;
}

/** Reads a date from outside, such as the one in a link. */
export function checkDate(given: unknown): Checked<ExactDate> {
  const { day, nanoseconds } = (given ?? {}) as Partial<Record<keyof ExactDate, unknown>>;
  if (!Number.isSafeInteger(day)) {
    return {
      fault: `The day is ${shown(day)}. Give a whole number of days, counted from day 0 of the release.`,
    };
  }
  if (
    !Number.isSafeInteger(nanoseconds) ||
    Number(nanoseconds) < 0 ||
    Number(nanoseconds) >= NANOSECONDS_A_DAY
  ) {
    const last = withCommas(NANOSECONDS_A_DAY - 1);
    return {
      fault: `The nanoseconds are ${shown(nanoseconds)}. Give a whole number from 0 to ${last}, counted from the start of the day.`,
    };
  }
  return {
    value: addSpan({ day: 0, nanoseconds: 0 }, { days: Number(day), nanoseconds: Number(nanoseconds) }),
  };
}
