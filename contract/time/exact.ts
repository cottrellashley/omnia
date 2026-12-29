import { andThen, number, optional, type Reader, record, say } from '../reading.ts';
import {
  addSpan,
  checkDate,
  compareDates,
  type ExactDate,
  faultInFiner,
  type Span,
  type Stretch,
} from './dates.ts';

const anything: Reader<unknown> = ({ value }) => value;

/** Reads a date that is given exactly, as a link and a page give it. */
export const exactDate: Reader<ExactDate> = andThen(
  record<{ day: unknown; nanoseconds: unknown; finer?: unknown }>({
    day: anything,
    nanoseconds: anything,
    finer: optional(anything),
  }),
  (parts, given) => {
    const { value, fault } = checkDate(parts);
    return fault === undefined ? value : say(given, fault);
  },
);

const whole = number('a whole number', Number.isSafeInteger);

const finer: Reader<string> = (given) => {
  const fault = faultInFiner(given.value);
  return fault === undefined ? String(given.value) : say(given, fault);
};

export const exactSpan: Reader<Span> = andThen(
  record<Span>({ days: whole, nanoseconds: whole, finer: optional(finer) }),
  (span) => {
    // However it was shared out over its parts, it is held in one way only.
    const { day: days, ...time } = addSpan({ day: 0, nanoseconds: 0 }, span);
    return { days, ...time };
  },
);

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
