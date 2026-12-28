/** Many readings of one thing, in short. The last four are in the unit of the readings. */
export interface Spread {
  readonly count: number;
  /** Half of the readings are no larger than this. */
  readonly middle: number;
  /** 95 of every 100 are no larger than this, and 99 of every 100 than the next. */
  readonly p95: number;
  readonly p99: number;
  readonly most: number;
}

export function spreadOf(readings: readonly number[]): Spread {
  const sorted = Float64Array.from(readings).sort();
  const most = sorted.at(-1);
  if (most === undefined || Number.isNaN(most)) throw new RangeError('There is no reading to sum up.');
  /** The smallest reading that so many of every hundred do not pass. */
  const at = (percent: number) => sorted[Math.ceil((percent * sorted.length) / 100) - 1] ?? most;
  return { count: sorted.length, middle: at(50), p95: at(95), p99: at(99), most };
}
