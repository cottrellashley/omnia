import { type Checked, shown } from '../checked.ts';
import { addSpan, NANOSECONDS_A_SECOND, spanOf } from './dates.ts';
import type { DateWithDoubt } from './given.ts';

/**
 * A clock of its own for one happening, whose steps are finer than a nanosecond, or are known from its own start and
 * not by the year.
 */
export interface Clock {
  readonly name: string;
  /** The length of a tick in seconds: 1, or a fraction in words, such as "1/1000" or "1/10^43". */
  readonly tick: number | string;
  /** Where tick 0 falls on the main line, and the doubt of that. */
  readonly zero: DateWithDoubt;
}

/** Where a tick of a clock falls on the main line. */
export interface DateOfTick extends DateWithDoubt {
  /** Whether the tick falls exactly on this date. Where it does not, it falls within the nanosecond that begins here. */
  readonly exact: boolean;
}

/** Where a tick falls on the main line. Its number is a whole one of any size, and less than 0 before tick 0. */
export function dateOfTick({ tick, zero }: Clock, number: bigint): DateOfTick {
  const { value: length, fault } = readTick(tick);
  if (fault !== undefined) throw new RangeError(fault);
  const nanoseconds = number * length.over * BigInt(NANOSECONDS_A_SECOND);
  return {
    date: addSpan(zero.date, spanOf(nanoseconds, length.under)),
    doubt: zero.doubt,
    exact: nanoseconds % length.under === 0n,
  };
}

interface Fraction {
  readonly over: bigint;
  readonly under: bigint;
}

const FRACTION = /^(\d+)(?:\^(\d\d?))?(?:\/(\d+)(?:\^(\d\d?))?)?$/;

/** Reads the length of a tick. It is never a decimal number, because such a number rounds most fractions. */
export function readTick(given: unknown): Checked<Fraction> {
  const [all, over = '0', power = '1', under = '1', underPower = '1'] = FRACTION.exec(String(given)) ?? [];
  const fraction = { over: BigInt(over) ** BigInt(power), under: BigInt(under) ** BigInt(underPower) };
  if (all !== undefined && fraction.over > 0n && fraction.under > 0n) return { value: fraction };
  return {
    fault: `The length of a tick is ${shown(given)}. Give seconds as a fraction, as in 1, 1/1000 or 1/10^43.`,
  };
}
