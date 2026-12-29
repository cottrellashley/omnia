import type { Checked } from '../checked.ts';
import { andThen, type Given, inside, list, optional, type Reader, record, refuse, say } from '../reading.ts';
import { lengthOfTimeMeant } from './as-meant.ts';
import type { Calendar } from './calendar.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  inSteps,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Span,
  STEPS_A_NANOSECOND,
  spanOfSteps,
} from './dates.ts';
import { type DateWithDoubt, readGivenDate } from './given.ts';

/** What the dates of a recipe are read with. */
export interface Dating {
  readonly calendar: Calendar;
  /** The present instant of the release, where it is known already. */
  readonly present?: ExactDate;
}

/** When something is there: from the instant of its start, and gone at that of its end. Without an end it is there still. */
export interface Life {
  readonly start: DateWithDoubt;
  readonly end?: DateWithDoubt;
}

export function life(dating: Dating): Reader<Life> {
  return endsLater(record<Life>({ start: date(dating), end: optional(date(dating)) }));
}

/** The life of something on a ground. */
export function lifeOnGround(dating: Dating): Reader<Life> {
  return andThen(life(dating), (life, given) => {
    for (const edge of ['start', 'end'] as const) onWhole(inside(given, edge), life[edge]);
    return life;
  });
}

/** Refuses a date for something on a ground that lies between two nanoseconds. The pages of a ground hold whole ones. */
export function onWhole(given: Given, date: DateWithDoubt | undefined): void {
  if (date?.date.finer === undefined) return;
  const said =
    'What is on a ground starts and ends on a whole nanosecond. Write no more than nine digits after';
  say(given, `${said} the point of the seconds.`);
}

/** Refuses what ends before it starts. */
export function endsLater<Timed extends Partial<Life>>(reader: Reader<Timed>): Reader<Timed> {
  return andThen(reader, (timed, given) => {
    const { start, end } = timed;
    if (!start || !end || compareDates(start.date, end.date) < 0) return timed;
    return say(given, 'This ends before it starts, or as it starts. Give an "end" later than the "start".');
  });
}

/** Reads a list in order of date. Only its first entry may leave its date out, and is then there from the start. */
export function inOrder<Entry extends { readonly date?: DateWithDoubt }>(
  item: Reader<Entry>,
): Reader<readonly Entry[]> {
  return andThen(list(item), (entries, given) => {
    for (const [at, { date }] of entries.entries()) {
      const before = entries[at - 1];
      if (!before) continue;
      if (!date) say(inside(given, at), 'This has no "date". Only the first of a list can leave it out.');
      if (before.date && compareDates(before.date.date, date.date) >= 0) {
        say(
          inside(given, at, 'date'),
          'This is no later than the one before it. Put the list in order of date.',
        );
      }
    }
    return entries;
  });
}

/** Whether a life lies within another one, from its start to its end. */
export function isWithin({ start, end }: Life, whole: Life): boolean {
  if (compareDates(start.date, whole.start.date) < 0) return false;
  return !whole.end || (end !== undefined && compareDates(end.date, whole.end.date) <= 0);
}

/** Whether two things stand at the same time, as far as is known. What has no life is there always. */
export function standTogether(one: Life | undefined, other: Life | undefined): boolean {
  return !mayBeGone(one, other) && !mayBeGone(other, one);
}

/** Whether the first may be gone by the time that the second comes, with the dates of both as loose as they are. */
function mayBeGone(first: Life | undefined, { start } = {} as Partial<Life>): boolean {
  if (!first?.end || !start) return false;
  return compareDates(first.end.date, addSpan(addSpan(start.date, start.doubt), first.end.doubt)) <= 0;
}

/** Whether something is there at a date. */
export function isThere(date: ExactDate, { start, end }: Life): boolean {
  return compareDates(start.date, date) <= 0 && (end === undefined || compareDates(date, end.date) < 0);
}

/** A date of something in the block, as loosely as its source gives it. Nothing in a release is later than its present. */
export function date({ calendar, present }: Dating): Reader<DateWithDoubt> {
  return andThen(looseDate(calendar), (known, given) => {
    if (!present || compareDates(known.date, present) <= 0) return known;
    return say(given, `This is later than the present of the release, ${calendar.inWords(present)}.`);
  });
}

/** An instant to reckon from, such as the one at which a planet faces one way. It may lie later than the present. */
export function instant({ calendar }: Dating): Reader<ExactDate> {
  return andThen(looseDate(calendar), (known) => known.date);
}

function looseDate(calendar: Calendar): Reader<DateWithDoubt> {
  return (given) => {
    const { value, fault } = readGivenDate(given.value, calendar, given.called);
    return fault === undefined ? value : say(given, fault);
  };
}

const LENGTH =
  /^(?<whole>-?\d{1,15})(?:\.(?<part>\d{1,30}))?(?: x 10\^(?<power>-?\d\d?))? (?<unit>second|minute|hour|day|year)s?$/;

const SECONDS: Readonly<Record<string, number>> = { second: 1, minute: 60, hour: 3_600, day: SECONDS_A_DAY };

/**
 * A length of time in words, such as "23.5 hours", "3 x 10^-36 seconds" or "10^-36 seconds". A year has the mean length of a
 * year in the calendar.
 */
export function lengthOfTime({ calendar }: Dating): Reader<Span> {
  return (given) => {
    const words = String(given.value).replace(/^10\^/, '1 x 10^');
    const { whole, part = '', power = '0', unit = '' } = LENGTH.exec(words)?.groups ?? {};
    if (whole === undefined) {
      const meant = lengthOfTimeMeant(given.value);
      return refuse(
        given,
        `Give a length of time in seconds, minutes, hours, days or years, as in 23.5 hours.${meant === undefined ? '' : ` ${meant}`}`,
      );
    }
    // The digits after the point are counted as if they stood before it, and the whole is then shared out.
    const [up, down] = [Math.max(0, Number(power)), Math.max(0, -Number(power))];
    const count = BigInt(whole + part) * 10n ** BigInt(up);
    const { value, fault } = timeOf(count, 10n ** BigInt(part.length + down), unit, calendar);
    return fault === undefined ? value : say(given, fault);
  };
}

/** The time that a count of units takes. The count is a fraction, so that it is rounded only once. */
function timeOf(count: bigint, dividedBy: bigint, unit: string, calendar: Calendar): Checked<Span> {
  const seconds = SECONDS[unit];
  if (seconds === undefined) return calendar.years(count, dividedBy);
  const steps = count * BigInt(seconds) * BigInt(NANOSECONDS_A_SECOND) * STEPS_A_NANOSECOND;
  return { value: spanOfSteps(steps, dividedBy) };
}

/** A length of time that is more than none, such as the time in which something comes round once. */
export function duration(dating: Dating): Reader<Span> {
  return andThen(lengthOfTime(dating), (span, given) => {
    return inSteps(span) > 0n ? span : refuse(given, 'Give a length of time longer than nothing.');
  });
}

/** The time in which something comes round once. It is told in whole nanoseconds, and takes one of them at least. */
export function onceRound(dating: Dating): Reader<Span> {
  return andThen(duration(dating), ({ days, nanoseconds }, given) => {
    if (days > 0 || nanoseconds > 0) return { days, nanoseconds };
    return refuse(
      given,
      'This would come round in less than a nanosecond. Give a longer time, or let it keep still.',
    );
  });
}
