import type { Release } from '../../contract/release.ts';
import {
  compareDates,
  compareSpans,
  type ExactDate,
  goneOn,
  inSteps,
  spanBetween,
  spanOfSteps,
} from '../../contract/time/dates.ts';
import { type ByFlow, isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import limits from '../../limits/limits.json' with { type: 'json' };

/** How far a run of the date has come: so many pictures since a date, of which so many are shown in a second. */
export interface Run {
  readonly from: ExactDate;
  /** How many pictures' time it has lasted. */
  readonly pictures: number;
  readonly aSecond: number;
  /** While another pace comes in: the one before it, and how long the change takes. */
  readonly change?: Change;
}

/**
 * A change from one pace to another. The speed goes evenly from the one to the other, so it never jumps. So does the clock
 * of OpenSpace (`interpolate` in `src/util/timemanager.cpp`), and its times are taken over from there.
 */
export interface Change {
  /** How fast time ran at the start of the run. */
  readonly before: Pace;
  /** How long the change takes from there on, in halves of a picture. */
  readonly halves: number;
  /**
   * The date at which time comes to rest at the end of the change, where that is to be a certain one. It does so whatever
   * pace the view still names.
   */
  readonly rest?: ExactDate;
}

const { comesInSeconds, stopsInSeconds } = limits.pictures.changeOfPace;

/** A run from a date on that goes over from one pace to another, by and by. */
export function runWithChange(from: ExactDate, before: Pace, to: Pace | ByFlow, aSecond: number): Run {
  const seconds = isStill(to) ? stopsInSeconds : comesInSeconds;
  return { from, pictures: 0, aSecond, change: { before, halves: Math.round(2 * seconds * aSecond) } };
}

/** A run in which time comes to rest at a date, in as many seconds as it takes to get there from the speed that it has. */
export function runInto(
  from: ExactDate,
  before: Pace,
  rest: ExactDate,
  seconds: number,
  aSecond: number,
): Run {
  const halves = Math.max(1, Math.round(2 * seconds * aSecond));
  return { from, pictures: 0, aSecond, change: { before, halves, rest } };
}

/** How long time takes to come to rest at a date, if its speed goes down evenly. Of a date that lies behind, less than 0. */
export function secondsInto(from: ExactDate, rest: ExactDate, speed: Pace): number {
  return (2 * Number(inSteps(spanBetween(from, rest)))) / Number(inSteps(speed));
}

/** How much of a change is still to come at a run, in halves of a picture. */
function toCome({ pictures, change }: Run): number {
  return change ? Math.max(0, change.halves - 2 * pictures) : 0;
}

/** Whether another pace is still coming in. */
export function isChanging(run: Run): boolean {
  return toCome(run) > 0;
}

/** How fast time runs at a run on its way to a pace. */
export function speedOf(run: Run, pace: Pace): Pace {
  const { change } = run;
  const [left, to] = [BigInt(toCome(run)), change?.rest ? STILL : pace];
  if (!change || left === 0n) return to;
  const halves = BigInt(change.halves);
  return spanOfSteps(inSteps(change.before) * left + inSteps(to) * (halves - left), halves);
}

/**
 * The same run, counted from the date that it has come to. The screen may show another count of pictures in a second from
 * there on. A change that is under way goes on along the same curve.
 */
export function countedFrom(run: Run, date: ExactDate, pace: Pace, aSecond = run.aSecond): Run {
  const left = Math.round((toCome(run) * aSecond) / run.aSecond);
  return {
    from: date,
    pictures: 0,
    aSecond,
    ...(left > 0 && { change: { ...run.change, before: speedOf(run, pace), halves: left } }),
  };
}

/**
 * How many of the finest steps of time a run has covered at a pace, and what that number still has to be divided by. It
 * follows from the count of its pictures, so a second's worth of them covers the pace exactly.
 */
function covered(
  { from, pictures, aSecond, change }: Run,
  pace: Pace,
): readonly [steps: bigint, dividedBy: bigint] {
  const [count, second, on] = [BigInt(pictures), BigInt(aSecond), inSteps(pace)];
  if (!change) return [on * count, second];
  const [before, halves] = [inSteps(change.before), BigInt(change.halves)];
  if (change.rest) {
    // What is still to go shrinks with the square of the time that is left. So the speed goes down evenly to nothing.
    const [all, left] = [inSteps(spanBetween(from, change.rest)), halves - 2n * count];
    return left > 0n ? [all * (halves * halves - left * left), halves * halves] : [all, 1n];
  }
  // Until the change is over, the speed grows by as much with each picture. From there on it stays.
  return 2n * count < halves
    ? [before * count * halves + (on - before) * count * count, second * halves]
    : [(before + on) * halves + 2n * on * (2n * count - halves), 4n * second];
}

/**
 * For how many seconds a run has gone by the flow of what is shown. While that comes in after another pace, less of each
 * second counts, and the rest of it is still covered at the pace before.
 */
export function secondsByFlow({ pictures, aSecond, change }: Run): number {
  if (!change) return pictures / aSecond;
  const { halves } = change;
  return 2 * pictures < halves ? pictures ** 2 / (aSecond * halves) : (4 * pictures - halves) / (4 * aSecond);
}

/** The date that a run at one pace has come to, and at most an end of the release. */
export function dateOf(
  run: Run,
  pace: Pace,
  { start, present }: Pick<Release, 'start' | 'present'>,
): ExactDate {
  const { from, change } = run;
  // Right there it is that very date. A sum could miss it by what is finer than a span as long as this one can say.
  if (change?.rest && !isChanging(run)) return change.rest;
  const [gone, by] = covered(run, pace);
  // Held against the ends before it is a date, because a date far beyond them may not be exact any more.
  const beyond = (end: ExactDate) => gone - inSteps(spanBetween(from, end)) * by;
  if (beyond(present) > 0n) return present;
  return beyond(start) < 0n ? start : goneOn(from, spanOfSteps(gone, by));
}

/** Whether a run is over at a date: at the start of the release on the way back, and at its present on the way on. */
export function isOverAt(
  date: ExactDate,
  pace: Pace,
  { start, present }: Pick<Release, 'start' | 'present'>,
): boolean {
  const way = compareSpans(pace, STILL);
  return way !== 0 && compareDates(date, way < 0 ? start : present) === 0;
}
