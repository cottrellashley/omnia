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
  /**
   * What has gone of the next nanosecond, as the digits after a point: "25" is a quarter of one. Only a date in the first
   * instants of something has it. It ends in no 0, so that each date is written in one way only. Decision note D-0031.
   */
  readonly finer?: string;
}

/** A length of time. One that runs back has fewer than 0 days, and all that is shorter than a day still counts forward. */
export interface Span {
  readonly days: number;
  readonly nanoseconds: number;
  readonly finer?: string;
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

/** How many digits can tell what is finer than a nanosecond. */
export const FINER_DIGITS = 45;

/** The finest step of time is 10^-54 of a second, and a nanosecond has this many of them. Nothing lasts for less than one. */
export const STEPS_A_NANOSECOND = 10n ** BigInt(FINER_DIGITS);

/** Less than 0 where the first date is the earlier one, and 0 where they are the same. */
export function compareDates(a: ExactDate, b: ExactDate): number {
  return a.day - b.day || a.nanoseconds - b.nanoseconds || compareFiner(a.finer, b.finer);
}

/** Less than 0 where the first span is the shorter one, and 0 where they are the same. */
export function compareSpans(a: Span, b: Span): number {
  return a.days - b.days || a.nanoseconds - b.nanoseconds || compareFiner(a.finer, b.finer);
}

/** Digits after a point stand in the order of plain text, as long as none of them ends in a 0. */
function compareFiner(a = '', b = ''): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** Whether a date lies in a stretch. Where one thing ends as another begins, one of the two is there, and never both. */
export function isDuring(date: ExactDate, { from, to }: Stretch): boolean {
  return compareDates(from, date) <= 0 && compareDates(date, to) < 0;
}

/** The time from one date to another. */
export function spanBetween(from: ExactDate, to: ExactDate): Span {
  const steps = from.finer === to.finer ? 0n : finerSteps(to) - finerSteps(from);
  return carried(to.day - from.day, to.nanoseconds - from.nanoseconds, steps);
}

/** The date that lies a span after another, or before it where the span runs back. */
export function addSpan(date: ExactDate, span: Span): ExactDate {
  const steps =
    date.finer === undefined && span.finer === undefined ? 0n : finerSteps(date) + finerSteps(span);
  const {
    days: day,
    nanoseconds,
    finer,
  } = carried(date.day + span.days, date.nanoseconds + span.nanoseconds, steps);
  return finer === undefined ? { day, nanoseconds } : { day, nanoseconds, finer };
}

/** As long a time, the other way. */
export function reversed({ days, nanoseconds, ...rest }: Span): Span {
  return carried(-days, -nanoseconds, -finerSteps(rest));
}

/** The last instant before a date. What ends at the date is still there, and what starts at it is not there yet. */
export function rightBefore(date: ExactDate): ExactDate {
  return addSpan(date, ONE_STEP_BACK);
}

const ONE_STEP_BACK = carried(0, 0, -1n);

/** What is finer than a nanosecond, in the finest steps. */
function finerSteps({ finer }: Pick<Span, 'finer'>): bigint {
  return finer === undefined ? 0n : BigInt(finer.padEnd(FINER_DIGITS, '0'));
}

/**
 * Moves whole nanoseconds out of the finest steps, and whole days out of the nanoseconds. So each date and each span is
 * written in one way only.
 */
function carried(days: number, nanoseconds: number, steps = 0n): Span {
  if (steps !== 0n) {
    const over = floor(steps, STEPS_A_NANOSECOND);
    const left = steps - over * STEPS_A_NANOSECOND;
    const whole = carried(days, nanoseconds + Number(over));
    if (left === 0n) return whole;
    return { ...whole, finer: String(left).padStart(FINER_DIGITS, '0').replace(/0+$/, '') };
  }
  const rest = ((nanoseconds % NANOSECONDS_A_DAY) + NANOSECONDS_A_DAY) % NANOSECONDS_A_DAY;
  const whole = days + (nanoseconds - rest) / NANOSECONDS_A_DAY;
  if (!Number.isSafeInteger(whole)) throw new RangeError('This date is too far from day 0 to be exact.');
  return { days: whole, nanoseconds: rest };
}

/** The nanoseconds of a date in digits, with what is finer after a point. No two dates of one day have the same. */
export function nanosecondsInDigits({
  nanoseconds,
  finer,
}: Pick<ExactDate, 'nanoseconds' | 'finer'>): string {
  return finer === undefined ? String(nanoseconds) : `${nanoseconds}.${finer}`;
}

/** A span in seconds, as one number. It is rounded, so nothing that has to be exact rests on it. */
export function inSeconds(span: Span): number {
  // What runs back is told by how much it lacks of whole days. As decimal numbers, those two would lose what is short.
  if (span.days < 0) return -inSeconds(reversed(span));
  const { days, nanoseconds, finer = '0' } = span;
  return days * SECONDS_A_DAY + (nanoseconds + Number(`0.${finer}`)) / NANOSECONDS_A_SECOND;
}

/** A span in nanoseconds, as one number. It is counted exactly, and rounded at the end. */
export function inNanoseconds(span: Span): number {
  if (span.finer === undefined) return Number(toNanoseconds(span));
  return Number(inSteps(span)) / Number(STEPS_A_NANOSECOND);
}

/** A span as one whole number of nanoseconds, of any size. What is finer than that is left out. */
export function toNanoseconds(span: Span): bigint {
  return BigInt(span.days) * BigInt(NANOSECONDS_A_DAY) + BigInt(span.nanoseconds);
}

/** A span as one whole number of the finest steps of time. */
export function inSteps(span: Span): bigint {
  return toNanoseconds(span) * STEPS_A_NANOSECOND + finerSteps(span);
}

/**
 * The span of so many nanoseconds, as a fraction. Where it does not fall on a whole nanosecond it is rounded down, to
 * the start of the one that it falls in.
 */
export function spanOf(nanoseconds: bigint, dividedBy = 1n): Span {
  const whole = floor(nanoseconds, dividedBy);
  const days = floor(whole, BigInt(NANOSECONDS_A_DAY));
  return carried(Number(days), Number(whole - days * BigInt(NANOSECONDS_A_DAY)));
}

/**
 * The span of so many of the finest steps, as a fraction. It is rounded down as well: to the nanosecond where it lasts for
 * a thousandth of a second or longer, and to the finest step where it is shorter.
 */
export function spanOfSteps(steps: bigint, dividedBy = 1n): Span {
  const whole = floor(steps, dividedBy);
  const nanoseconds = floor(whole, STEPS_A_NANOSECOND);
  const { days, nanoseconds: rest } = spanOf(nanoseconds);
  const span = carried(days, rest, whole - nanoseconds * STEPS_A_NANOSECOND);
  return isShort(span) ? span : { days, nanoseconds: rest };
}

/** Whether a span is shorter than a thousandth of a second, whichever way it runs. */
function isShort({ days, nanoseconds }: Span): boolean {
  const short = NANOSECONDS_A_SECOND / 1000;
  return days === 0 ? nanoseconds < short : days === -1 && nanoseconds >= NANOSECONDS_A_DAY - short;
}

/**
 * The date that something has come to that went on from another one for some time. Once that is a thousandth of a second,
 * nobody sees what is finer than a nanosecond, and the date does without it.
 */
export function goneOn(from: ExactDate, by: Span): ExactDate {
  const date = addSpan(from, by);
  return isShort(by) ? date : { day: date.day, nanoseconds: date.nanoseconds };
}

function floor(number: bigint, by: bigint): bigint {
  const whole = number / by;
  return whole * by > number ? whole - 1n : whole;
}

/** Reads a date from outside, such as the one in a link. */
export function checkDate(given: unknown): Checked<ExactDate> {
  const { day, nanoseconds, finer } = (given ?? {}) as Partial<Record<keyof ExactDate, unknown>>;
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
  const fault = finer === undefined ? undefined : faultInFiner(finer);
  if (fault !== undefined) return { fault };
  const span = { days: Number(day), nanoseconds: Number(nanoseconds) };
  return {
    value: addSpan(
      { day: 0, nanoseconds: 0 },
      finer === undefined ? span : { ...span, finer: String(finer) },
    ),
  };
}

/** What is wrong with what a date from outside says of the next nanosecond, if anything is. */
export function faultInFiner(finer: unknown): string | undefined {
  if (typeof finer === 'string' && /^\d+$/.test(finer) && finer.length <= FINER_DIGITS) return undefined;
  return `What is finer than a nanosecond is ${shown(finer)}. Give the digits after the point, and ${FINER_DIGITS} of them at most.`;
}
