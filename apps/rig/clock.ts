/** A stretch of time, from one instant to another, in milliseconds. */
export type Stretch = readonly [number, number];

/*
 * Each thread counts its instants from its own start. So an instant that goes from one thread to another is counted
 * from 1970, and the other thread counts it back.
 */

export function toShared(instant: number): number {
  return performance.timeOrigin + instant;
}

export function fromShared(instant: number): number {
  return instant - performance.timeOrigin;
}
