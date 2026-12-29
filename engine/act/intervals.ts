import { crossed, lastReached } from '../../contract/time/notches.ts';

/** A page of records dated in one unit, such as calendar years or whole days.
 * Source order decides the drawing order. Several records may change together.
 */
export interface Interval<T> {
  readonly from: number;
  readonly until: number;
  readonly value: T;
}
export interface Change<T> {
  readonly at: number;
  readonly active: readonly T[];
}

/**
 * Compile at page load. Only change dates cost space. Store each value by reference in
 * the bands it covers, once per result. Work is O(n log n + output), even for disjoint lives.
 * This is for bounded pages, never for an entire planet's inventory of individual objects.
 */
export function indexIntervals<T>(rows: readonly Interval<T>[]): readonly Change<T>[] {
  const dates = new Set<number>();
  for (const { from, until } of rows) {
    if (!Number.isFinite(from) || !(from < until))
      throw new RangeError('Give a finite start and a later end.');
    dates.add(from);
    if (until !== Infinity) dates.add(until);
  }
  const index = [...dates].sort((a, b) => a - b).map((at) => ({ at, active: [] as T[] }));
  for (const { from, until, value } of rows) {
    const start = lastReached(index, (change) => change.at <= from);
    for (let i = start; i < index.length; i++) {
      const change = index[i];
      if (!change || change.at >= until) break;
      change.active.push(value);
    }
  }
  return index;
}
const none: readonly never[] = [];
function reached<T>(index: readonly Change<T>[], when: number) {
  return lastReached(index, (change) => change.at <= when);
}
/** A direct seek has no side effects and no memory of the route. */
export function activeAt<T>(index: readonly Change<T>[], when: number): readonly T[] {
  return index[reached(index, when)]?.active ?? none;
}

/** Playback sees even a brief episode between pictures. On rewind the state at a crossed
 * boundary returns to the band immediately before it. Sample the destination separately.
 */
export function changesBetween<T>(index: readonly Change<T>[], from: number, to: number) {
  const start = reached(index, from),
    end = reached(index, to);
  const forward = end > start;
  return crossed(index, start, end).map((step, i) => {
    const prior = index[forward ? start + i : start - i - 1]?.active ?? none;
    return { at: step.at, before: forward ? prior : step.active, after: forward ? step.active : prior };
  });
}
