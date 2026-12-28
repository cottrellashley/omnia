import { type Checked, withCommas } from '../checked.ts';
import { type ExactDate, type Span, spanBetween, toNanoseconds } from './dates.ts';

/** How a page counts its dates: from an epoch of its own, in a unit of its own. */
export interface PageTime {
  readonly epoch: ExactDate;
  readonly unit: Span;
}

/** A 32-bit number holds every whole number exactly up to this one, and beyond it only some. */
const FURTHEST = 2 ** 24;

/** A date as the chip gets it: a whole number of units from the epoch of its page, exact in a 32-bit number. */
export function onChip(date: ExactDate, { epoch, unit }: PageTime): Checked<number> {
  const span = toNanoseconds(spanBetween(epoch, date));
  const size = toNanoseconds(unit);
  if (size <= 0n) throw new RangeError('The unit of a page has to be longer than nothing.');
  if (span % size !== 0n) {
    return { fault: 'The date falls between two units of its page. Count the page in a finer unit.' };
  }
  const units = Number(span / size);
  if (Math.abs(units) <= FURTHEST) return { value: units };
  return {
    fault:
      `The date lies ${withCommas(Math.abs(units))} units from the epoch of its page, and a 32-bit number is exact ` +
      `only up to ${withCommas(FURTHEST)}. Cut the page shorter in time, or count it in a coarser unit.`,
  };
}
