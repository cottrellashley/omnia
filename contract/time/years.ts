import type { ExactDate } from './dates.ts';

/*
 * Years as plain numbers, for whatever is told by the year and not by the day: how far a town reached, or how much ice lay
 * on the land. Every year is taken to be as long as the mean one. So the date that a year begins on may be off by a day.
 */

/** How long a year is on average, in days. */
const DAYS_A_YEAR = 365.2425;

/** The date on which a year begins, by the day on which the year 0 does. The year may be a part of one. */
export function dateOfYear(year: number, yearZero: number): ExactDate {
  return { day: Math.floor(yearZero + year * DAYS_A_YEAR), nanoseconds: 0 };
}

/** The year in which a date lies, with parts of a year. */
export function yearOf({ day }: Pick<ExactDate, 'day'>, yearZero: number): number {
  return (day - yearZero) / DAYS_A_YEAR;
}
