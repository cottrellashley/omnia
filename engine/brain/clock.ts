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
import type { PaceShare } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { softly } from './widths.ts';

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
  /** How long the speed takes to change, in halves of a picture. */
  readonly halves: number;
  /**
   * The date at which time comes to rest at the end of the change, where that is to be a certain one. It does so whatever
   * pace the view still names.
   */
  readonly rest?: ExactDate;
  /** How whatever goes round turns over to the new pace. Without it, that goes by the speed of each picture. */
  readonly turn?: TurnOver;
}

/**
 * How a picture goes over from the way in which whatever goes round is shown at one pace to that at another, by decision
 * note D-0220. A date that runs faster and faster would pass the pace at which something comes to a stand within one
 * picture. So the date keeps the slower of the two paces for as long as this takes.
 */
export interface TurnOver {
  /** The paces by which it was shown at the start of the change. */
  readonly from: readonly PaceShare[];
  /** The date on which it begins to go over from them. */
  readonly since: ExactDate;
  /** How long it takes in all, in halves of a picture. */
  readonly halves: number;
  /** How much of that was over at the start of the run. */
  readonly gone: number;
  /** Whether it comes before the speed changes, or after it. */
  readonly isFirst: boolean;
}

const { comesInSeconds, stopsInSeconds } = limits.pictures.changeOfPace;

/**
 * A run from a date on that goes over from one pace to another, by and by. It takes no longer than it would take to an end
 * of the release at the pace before, where that is said. So on its way to a far slower one, time covers half of what is left
 * at most, and never runs into the end.
 */
export function runWithChange(
  from: ExactDate,
  before: Pace,
  to: Pace | ByFlow,
  aSecond: number,
  untilEnd = Number.POSITIVE_INFINITY,
): Run {
  const seconds = Math.min(untilEnd, isStill(to) ? stopsInSeconds : comesInSeconds);
  return { from, pictures: 0, aSecond, change: { before, halves: halvesIn(seconds, aSecond) } };
}

/** So many seconds in halves of a picture. */
export function halvesIn(seconds: number, aSecond: number): number {
  return Math.round(2 * seconds * aSecond);
}

/** A run in which time comes to rest at a date, in as many seconds as it takes to get there from the speed that it has. */
export function runInto(
  from: ExactDate,
  before: Pace,
  rest: ExactDate,
  seconds: number,
  aSecond: number,
): Run {
  const halves = Math.max(1, halvesIn(seconds, aSecond));
  return { from, pictures: 0, aSecond, change: { before, halves, rest } };
}

/** How long time takes to come to rest at a date, if its speed goes down evenly. Of a date that lies behind, less than 0. */
export function secondsInto(from: ExactDate, rest: ExactDate, speed: Pace): number {
  return (2 * Number(inSteps(spanBetween(from, rest)))) / Number(inSteps(speed));
}

/** How long a run has been in each part of its change, in halves of a picture. The speed has no end to its own. */
interface Parts {
  /** Whatever goes round has turned over for so long since the start of the run. */
  readonly turned: number;
  /** The speed has changed for so long, or has stood at the new pace since. */
  readonly sped: number;
}

function partsOf({ pictures, change }: Run): Parts {
  const gone = 2 * pictures;
  const { halves = 0, turn } = change ?? {};
  if (!turn) return { turned: 0, sped: gone };
  const turns = turn.halves - turn.gone;
  if (!turn.isFirst) return { turned: Math.min(turns, Math.max(0, gone - halves)), sped: gone };
  return { turned: Math.min(turns, gone), sped: Math.max(0, gone - turns) };
}

/** How much of a change is still to come at a run, in halves of a picture. */
function toCome({ pictures, change }: Run): number {
  if (!change) return 0;
  const { halves, turn } = change;
  return Math.max(0, halves + (turn ? turn.halves - turn.gone : 0) - 2 * pictures);
}

/** Whether another pace is still coming in. */
export function isChanging(run: Run): boolean {
  return toCome(run) > 0;
}

/** How fast time runs at a run on its way to a pace. */
export function speedOf(run: Run, pace: Pace): Pace {
  const { change } = run;
  const left = change ? BigInt(Math.max(0, change.halves - partsOf(run).sped)) : 0n;
  const to = change?.rest ? STILL : pace;
  if (!change || left === 0n) return to;
  const halves = BigInt(change.halves);
  return spanOfSteps(inSteps(change.before) * left + inSteps(to) * (halves - left), halves);
}

/** By which paces a picture shows whatever goes round, at a run on its way to a pace. */
export function roundsByOf(run: Run, pace: Pace): readonly PaceShare[] {
  const { change } = run;
  if (!change?.turn) return byOne(speedOf(run, pace), run.from);
  const { from, since, halves, gone, isFirst } = change.turn;
  const { turned, sped } = partsOf(run);
  if (gone + turned >= halves && (isFirst || sped >= change.halves)) return byOne(pace, since);
  const counts = halves === 0 ? 0 : softly((gone + turned) / halves);
  if (counts === 0) return from;
  const before = from.map((one) => ({ ...one, counts: one.counts * (1 - counts) }));
  return [...before, { pace, counts, since }];
}

/** Whatever goes round is shown by one pace alone. Since when it is makes no difference to that. */
export function byOne(pace: Pace, since: ExactDate): readonly PaceShare[] {
  return [{ pace, counts: 1, since }];
}

/**
 * The same run, counted from the date that it has come to. The screen may show another count of pictures in a second from
 * there on. A change that is under way goes on along the same curve.
 */
export function countedFrom(run: Run, date: ExactDate, pace: Pace, aSecond = run.aSecond): Run {
  const { change } = run;
  const on = { from: date, pictures: 0, aSecond };
  if (!change || !isChanging(run)) return on;
  const { turned, sped } = partsOf(run);
  const [halves, turns, gone] = [
    Math.max(0, change.halves - sped),
    change.turn?.halves ?? 0,
    (change.turn?.gone ?? 0) + turned,
  ].map((halves) => Math.round((halves * aSecond) / run.aSecond)) as [number, number, number];
  const turn = change.turn && { ...change.turn, halves: turns, gone };
  return { ...on, change: { ...change, before: speedOf(run, pace), halves, ...(turn && { turn }) } };
}

/**
 * How many of the finest steps of time a run has covered at a pace, and what that number still has to be divided by. It
 * follows from the count of its pictures, so a second's worth of them covers the pace exactly.
 */
function covered(run: Run, pace: Pace): readonly [steps: bigint, dividedBy: bigint] {
  const { from, pictures, aSecond, change } = run;
  const [second, on] = [BigInt(aSecond), inSteps(pace)];
  if (!change) return [on * BigInt(pictures), second];
  const [before, halves] = [inSteps(change.before), BigInt(change.halves)];
  const { turned, sped } = partsOf(run);
  const since = BigInt(sped);
  if (change.rest) {
    // What is still to go shrinks with the square of the time that is left. So the speed goes down evenly to nothing.
    const [all, left] = [inSteps(spanBetween(from, change.rest)), halves - since];
    return [all * (halves * halves - left * left), halves * halves];
  }
  // While whatever goes round turns over first, time goes on as it did.
  const waited = change.turn?.isFirst ? 2n * before * BigInt(turned) : 0n;
  // Until the change is over, the speed grows by as much with each picture. From there on it stays.
  return since < halves
    ? [waited * halves + 2n * before * since * halves + (on - before) * since * since, 4n * second * halves]
    : [waited + (before + on) * halves + 2n * on * (since - halves), 4n * second];
}

/**
 * For how many seconds a run has gone by the flow of what is shown. While that comes in after another pace, less of each
 * second counts, and the rest of it is still covered at the pace before.
 */
export function secondsByFlow(run: Run): number {
  const { pictures, aSecond, change } = run;
  if (!change) return pictures / aSecond;
  const { halves } = change;
  const { sped } = partsOf(run);
  return sped < halves ? sped ** 2 / (4 * aSecond * halves) : (2 * sped - halves) / (4 * aSecond);
}

/** The date that a run at one pace has come to, and at most an end of the release. */
export function dateOf(
  run: Run,
  pace: Pace,
  { start, present }: Pick<Release, 'start' | 'present'>,
): ExactDate {
  const { from, change } = run;
  // Right there it is that very date. A sum could miss it by what is finer than a span as long as this one can say.
  if (change?.rest && partsOf(run).sped >= change.halves) return change.rest;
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
