import type { Checked } from '../checked.ts';
import type { ExactDate, Span, Stretch } from './dates.ts';
import { gregorian } from './gregorian.ts';

/** A named way to turn a date into words and back, for showing it and for typing it. */
export interface Calendar {
  readonly name: string;
  /** The date in words, exact to the nanosecond. Read back, they give the same date. */
  inWords(date: ExactDate): string;
  /** The stretch that some words name: the whole of a year, a month or a day, or an instant, which has no length. */
  read(words: string): Checked<Stretch>;
  /** The time that some years take, at the mean length of a year in this calendar. The count may be a fraction. */
  years(count: number | bigint, dividedBy?: bigint): Checked<Span>;
}

/** What a release says of its calendar. */
export interface CalendarOfRelease {
  readonly name: string;
  /** The day of this calendar on which day 0 falls, in words. */
  readonly dayZero: string;
}

/** The calendars that a release can name. Each is given the words for day 0. */
const CALENDARS: ReadonlyMap<string, (dayZero: string) => Checked<Calendar>> = new Map([
  ['gregorian', gregorian],
]);

export function calendarOf({ name, dayZero }: CalendarOfRelease): Checked<Calendar> {
  const calendar = CALENDARS.get(name);
  if (calendar) return calendar(dayZero);
  return { fault: `There is no calendar "${name}". Name one of these: ${[...CALENDARS.keys()].join(', ')}.` };
}
