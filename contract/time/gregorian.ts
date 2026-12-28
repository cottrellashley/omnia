import { type Checked, shown, withCommas } from '../checked.ts';
import { dateMeant } from './as-meant.ts';
import type { Calendar } from './calendar.ts';
import {
  addSpan,
  NANOSECONDS_A_SECOND,
  SECONDS_A_DAY,
  type Span,
  type Stretch,
  spanBetween,
  spanOf,
} from './dates.ts';

/**
 * The Gregorian calendar, carried back before its invention and forward without end. It has a year 0, and the years
 * before that one count down: -1, -2 and so on. No second is ever added to a day.
 */
export function gregorian(dayZero: string): Checked<Calendar> {
  // Inside this file days are counted from the start of year 0. The words for day 0 say how far that is from there.
  const start = stretchOf(dayZero, 0);
  if (start.fault !== undefined) return { fault: `Day 0 cannot be placed. ${start.fault}` };
  const { from, to } = start.value;
  if (spanBetween(from, to).days !== 1) {
    return { fault: `Day 0 cannot be placed at ${shown(dayZero)}. Name one day, as in 120-03-09.` };
  }
  return {
    value: {
      name: 'gregorian',
      inWords: (date) => {
        const { day, nanoseconds, finer } = addSpan(date, { days: from.day, nanoseconds: 0 });
        return `${dayInWords(day)} ${timeInWords(nanoseconds, finer)}`;
      },
      read: (words) => stretchOf(words, from.day),
      years,
    },
  };
}

const HOURS_A_DAY = 24;
const MINUTES_AN_HOUR = 60;
const SECONDS_A_MINUTE = 60;

const MONTHS = [
  ['January', 31],
  ['February', 28],
  ['March', 31],
  ['April', 30],
  ['May', 31],
  ['June', 30],
  ['July', 31],
  ['August', 31],
  ['September', 30],
  ['October', 31],
  ['November', 30],
  ['December', 31],
] as const;

/** The calendar repeats itself after so many years, which hold so many days. */
const CYCLE = { years: 400, days: 146_097 };

/** No year further away than this is read. Up to here the count of days is exact, wherever day 0 falls. */
const LAST_YEAR = 10_000_000_000_000;

function years(count: number | bigint, dividedBy = 1n): Checked<Span> {
  if (typeof count === 'number' && !Number.isSafeInteger(count)) {
    return { fault: `The count of years is ${shown(count)}. Give a whole number.` };
  }
  const furthest = BigInt(LAST_YEAR) * dividedBy;
  if (count > furthest || count < -furthest) {
    const given = dividedBy === 1n ? count : Number(count) / Number(dividedBy);
    return { fault: `The count of years is ${shown(given)}. Give no more than ${withCommas(LAST_YEAR)}.` };
  }
  const seconds = BigInt(count) * BigInt(CYCLE.days) * BigInt(SECONDS_A_DAY);
  return { value: spanOf(seconds * BigInt(NANOSECONDS_A_SECOND), BigInt(CYCLE.years) * dividedBy) };
}

/** The days from the start of year 0 to the start of another year. Every fourth year has one more, save some. */
function daysBeforeYear(year: number): number {
  return 365 * year + Math.ceil(year / 4) - Math.ceil(year / 100) + Math.ceil(year / 400);
}

/** The days from the start of a year to the start of each of its months, and at last to the start of the next year. */
function daysBeforeMonths(year: number): number[] {
  const leapDays = daysBeforeYear(year + 1) - daysBeforeYear(year) - 365;
  const before = [0];
  for (const [month, days] of MONTHS) {
    before.push((before.at(-1) ?? 0) + days + (month === 'February' ? leapDays : 0));
  }
  return before;
}

const WORDS =
  /^(?<year>-?\d+)(?:-(?<month>\d\d?)(?:-(?<day>\d\d?)(?:[ T](?<hour>\d\d?):(?<minute>\d\d)(?::(?<second>\d\d)(?:\.(?<fraction>\d{1,9}(?<finer>\d{1,45})?))?)?)?)?)?$/;

const AS_IN = 'Write the year first, as in 120, 120-03, 120-03-09 or 120-03-09 14:30:05.25.';

/** The stretch that some words name, in days from another day than the start of year 0. */
function stretchOf(words: string, dayZero: number): Checked<Stretch> {
  const parts = WORDS.exec(words.trim())?.groups;
  if (!parts) {
    const meant = dateMeant(
      words,
      MONTHS.map(([name]) => name),
    );
    return { fault: `${shown(words)} is no date of this calendar. ${meant ?? AS_IN}` };
  }
  const { month, day, hour, minute, second = '0', fraction = '', finer } = parts;

  const year = Number(parts.year) + 0;
  if (Math.abs(year) > LAST_YEAR) {
    return {
      fault: `The year ${parts.year} is too far away to be exact. Stay within ${withCommas(LAST_YEAR)} years.`,
    };
  }
  const start = daysBeforeYear(year) - dayZero;
  if (month === undefined) return wholeDays(start, daysBeforeYear(year + 1) - dayZero);

  const [name] = MONTHS[Number(month) - 1] ?? [];
  if (name === undefined)
    return { fault: `The month is ${Number(month)}. Give one from 1 to ${MONTHS.length}.` };
  const [first = 0, next = 0] = daysBeforeMonths(year).slice(Number(month) - 1);
  if (day === undefined) return wholeDays(start + first, start + next);

  const length = next - first;
  if (Number(day) < 1 || Number(day) > length) {
    return {
      fault: `${name} of the year ${parts.year} has ${length} days, so it has no day ${Number(day)}.`,
    };
  }
  const today = start + first + Number(day) - 1;
  if (hour === undefined) return wholeDays(today, today + 1);

  const clock = {
    hour: [hour, HOURS_A_DAY],
    minute: [minute, MINUTES_AN_HOUR],
    second: [second, SECONDS_A_MINUTE],
  };
  for (const [part, [given, count]] of Object.entries(clock)) {
    if (Number(given) >= Number(count)) {
      return { fault: `The ${part} is ${Number(given)}. Give one from 0 to ${Number(count) - 1}.` };
    }
  }
  const seconds = (Number(hour) * MINUTES_AN_HOUR + Number(minute)) * SECONDS_A_MINUTE + Number(second);
  const nanoseconds = seconds * NANOSECONDS_A_SECOND + Number(fraction.slice(0, 9).padEnd(9, '0'));
  // A sum writes it without the zeros at its end.
  const instant = addSpan({ day: today, nanoseconds }, { days: 0, nanoseconds: 0, ...(finer && { finer }) });
  return { value: { from: instant, to: instant } };
}

function wholeDays(from: number, to: number): Checked<Stretch> {
  return { value: { from: { day: from, nanoseconds: 0 }, to: { day: to, nanoseconds: 0 } } };
}

function dayInWords(day: number): string {
  // A first guess, which can be one year out.
  let year = Math.floor((day * CYCLE.years) / CYCLE.days);
  while (daysBeforeYear(year) > day) year -= 1;
  while (daysBeforeYear(year + 1) <= day) year += 1;
  const dayOfYear = day - daysBeforeYear(year);
  const before = daysBeforeMonths(year);
  const month = before.findLastIndex((days) => days <= dayOfYear);
  const sign = year < 0 ? '-' : '';
  return `${sign}${padded(Math.abs(year), 4)}-${padded(month + 1, 2)}-${padded(dayOfYear - (before[month] ?? 0) + 1, 2)}`;
}

function timeInWords(nanoseconds: number, finer = ''): string {
  const seconds = Math.floor(nanoseconds / NANOSECONDS_A_SECOND);
  const minutes = Math.floor(seconds / SECONDS_A_MINUTE);
  const hour = Math.floor(minutes / MINUTES_AN_HOUR);
  const parts = [hour, minutes % MINUTES_AN_HOUR, seconds % SECONDS_A_MINUTE];
  const fraction = `${padded(nanoseconds % NANOSECONDS_A_SECOND, 9)}${finer}`.replace(/0+$/, '');
  return parts.map((part) => padded(part, 2)).join(':') + (fraction && `.${fraction}`);
}

function padded(number: number, digits: number): string {
  return String(number).padStart(digits, '0');
}
