import { type Checked, shown } from '../checked.ts';
import type { Calendar } from './calendar.ts';
import {
  addSpan,
  compareDates,
  compareSpans,
  type ExactDate,
  type Span,
  type Stretch,
  spanBetween,
  spanOf,
  toNanoseconds,
} from './dates.ts';

/**
 * A date as a recipe gives it, as loosely as its source does.
 *
 *     1200                                     a year
 *     120-03-09 14:30                          a month, a day or an instant, in the words of the calendar
 *     { year: -300000000, doubt: 2000000 }     a year with a doubt, both in years
 *     { from: 1200, to: 1250 }                 a span, to the end of the last year
 *     { from: 1200, to: 1250, best: 1210 }     a span with its most likely date
 */
export type GivenDate =
  | Words
  | { readonly year: number; readonly doubt: number }
  | { readonly from: Words; readonly to: Words; readonly best?: Words };

type Words = number | string;

/** The one exact date that decides what is there, and how far the true date may lie from it, either way. */
export interface DateWithDoubt {
  readonly date: ExactDate;
  readonly doubt: Span;
}

/** Turns a date from a recipe into one exact date and its doubt. A message calls it by the name that it goes by. */
export function readGivenDate(
  given: unknown,
  calendar: Calendar,
  called = 'The date',
): Checked<DateWithDoubt> {
  if (typeof given === 'number' || typeof given === 'string') {
    const { value, fault } = readWords(given, calendar);
    return fault === undefined ? { value: middleOf(value) } : { fault };
  }
  const parts = typeof given === 'object' && given !== null ? given : {};
  const keys = Object.keys(parts).sort().join(', ');
  if (keys === 'doubt, year') return withDoubt(parts as { year: unknown; doubt: unknown }, calendar);
  if (keys === 'from, to' || keys === 'best, from, to') {
    return withinSpan(parts as { from: unknown; to: unknown; best?: unknown }, calendar);
  }
  return {
    fault:
      `${called} is ${shown(given)}. Give a year, a date in words, a year with a doubt, as in ` +
      '{ year: 1200, doubt: 5 }, or a span, as in { from: 1200, to: 1250 }.',
  };
}

function withDoubt(given: { year: unknown; doubt: unknown }, calendar: Calendar): Checked<DateWithDoubt> {
  if (!Number.isSafeInteger(given.year)) {
    return { fault: `The year is ${shown(given.year)}. Beside a doubt, give a whole year.` };
  }
  if (!Number.isSafeInteger(given.doubt) || Number(given.doubt) < 1) {
    return {
      fault: `The doubt is ${shown(given.doubt)}. Give whole years, and at least 1. A year alone is already in doubt by half a year.`,
    };
  }
  const year = readWords(given.year, calendar);
  if (year.fault !== undefined) return year;
  const doubt = calendar.years(Number(given.doubt));
  if (doubt.fault !== undefined) return doubt;
  return { value: { date: middleOf(year.value).date, doubt: doubt.value } };
}

function withinSpan(
  given: { from: unknown; to: unknown; best?: unknown },
  calendar: Calendar,
): Checked<DateWithDoubt> {
  const first = readWords(given.from, calendar);
  if (first.fault !== undefined) return first;
  const last = readWords(given.to, calendar);
  if (last.fault !== undefined) return last;
  // The end of one year is the start of the next, so the two starts are held against each other.
  if (compareDates(last.value.from, first.value.from) < 0) {
    return {
      fault: `The span runs from ${shown(given.from)} back to ${shown(given.to)}. Give a "to" that does not start before the "from".`,
    };
  }
  const span = { from: first.value.from, to: last.value.to };
  if (given.best === undefined) return { value: middleOf(span) };

  const best = readWords(given.best, calendar);
  if (best.fault !== undefined) return best;
  const { date } = middleOf(best.value);
  if (compareDates(date, span.from) < 0 || compareDates(date, span.to) > 0) {
    return {
      fault: `The best date, ${shown(given.best)}, lies outside its span from ${shown(given.from)} to ${shown(given.to)}.`,
    };
  }
  const [before, after] = [spanBetween(span.from, date), spanBetween(date, span.to)];
  return { value: { date, doubt: compareSpans(before, after) > 0 ? before : after } };
}

function readWords(given: unknown, calendar: Calendar): Checked<Stretch> {
  if (typeof given === 'string') return calendar.read(given);
  if (Number.isSafeInteger(given)) return calendar.read(String(given));
  return { fault: `The date is ${shown(given)}. Give a whole year, or a date in words.` };
}

/** The middle of a stretch, with a doubt that reaches both of its ends. An instant has no doubt. */
function middleOf({ from, to }: Stretch): DateWithDoubt {
  const date = addSpan(from, spanOf(toNanoseconds(spanBetween(from, to)), 2n));
  return { date, doubt: spanBetween(date, to) };
}
