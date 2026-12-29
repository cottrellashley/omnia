import type { ExactDate } from './dates.ts';

/*
 * Years as plain numbers, for whatever goes by rules and not by a calendar.
 *
 * A rule for the fields of an age says 1850 and means about that. So it counts in years of the mean length, from the day of
 * the release on which the year 0 begins, and a year may be a part of one. Whoever needs a true date asks the calendar.
 */

/** The mean length of a year in the Gregorian calendar, in days. */
const DAYS_A_YEAR = 365.2425;

/** The day in some year, to the nearest whole one. */
export function dateOfYear(year: number, yearZero: number): ExactDate {
  return { day: Math.round(yearZero + year * DAYS_A_YEAR) + 0, nanoseconds: 0 };
}

/** The year of a date, with the part of it that is gone. */
export function yearOf({ day }: Pick<ExactDate, 'day'>, yearZero: number): number {
  return (day - yearZero) / DAYS_A_YEAR;
}
