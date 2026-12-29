import type { Checked } from '../../../contract/checked.ts';
import { type Calendar, calendarOf } from '../../../contract/time/calendar.ts';
import { type ExactDate, FINER_DIGITS } from '../../../contract/time/dates.ts';
import gates from '../../gates.json' with { type: 'json' };
import { randomWholes } from '../../random.ts';

/** The last nanosecond of any day. */
export const LAST = 86_399_999_999_999;

/** A made-up release. Its first day lies 13.8 billion years back, and its present a little after day 0. */
export const RELEASE = {
  calendar: { name: 'gregorian', dayZero: '120-03-09' },
  first: { day: -5_040_346_500_000, nanoseconds: 0 },
  present: { day: 9_861, nanoseconds: 34_200_000_000_000 },
};

/** As many random dates as gate 6 asks for, from the first day of the release to its present. */
export function randomDates(seed: bigint): ExactDate[] {
  const random = randomWholes(seed);
  return Array.from({ length: gates[6].dates }, () => ({
    day: random(RELEASE.first.day, RELEASE.present.day),
    nanoseconds: random(0, LAST + 1),
  }));
}

/** As many random parts of a nanosecond, of any size down to the finest step, each written as a date writes it. */
export function randomFiner(seed: bigint): { finer: string }[] {
  const random = randomWholes(seed);
  return Array.from({ length: gates[6].dates }, () => {
    const digits = Array.from({ length: random(0, FINER_DIGITS) }, () => random(0, 10)).join('');
    return { finer: `${random(0, 2) === 0 ? digits.replace(/\d/g, '0') : digits}${random(1, 10)}` };
  });
}

/** What a check found sound. */
export function sound<Value>({ value, fault }: Checked<Value>): Value {
  if (fault !== undefined) throw new Error(fault);
  return value as Value;
}

/** The Gregorian calendar with day 0 on this day of it. */
export function gregorianFrom(dayZero: string): Calendar {
  return sound(calendarOf({ name: 'gregorian', dayZero }));
}
