import { andThen, number, type Reader, record, say } from '../reading.ts';
import {
  checkDate,
  compareDates,
  type ExactDate,
  type Span,
  type Stretch,
  spanOf,
  toNanoseconds,
} from './dates.ts';

const anything: Reader<unknown> = ({ value }) => value;

/** Reads a date that is given exactly, as a link and a page give it. */
export const exactDate: Reader<ExactDate> = andThen(
  record<{ day: unknown; nanoseconds: unknown }>({ day: anything, nanoseconds: anything }),
  (parts, given) => {
    const { value, fault } = checkDate(parts);
    return fault === undefined ? value : say(given, fault);
  },
);

const whole = number('a whole number', Number.isSafeInteger);

export const exactSpan: Reader<Span> = andThen(record<Span>({ days: whole, nanoseconds: whole }), (span) => {
  // However it was shared out over the two numbers, it is held in one way only.
  return spanOf(toNanoseconds(span));
});

export const stretch: Reader<Stretch> = andThen(
  record<Stretch>({ from: exactDate, to: exactDate }),
  (stretch, given) => {
    if (compareDates(stretch.from, stretch.to) < 0) return stretch;
    return say(
      given,
      'This stretch ends before it begins, or as it begins. Give a "to" later than the "from".',
    );
  },
);
