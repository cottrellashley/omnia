import { compareSpans } from '../../contract/time/dates.ts';
import { secondsBetween } from '../../contract/time/flowing.ts';
import { isByFlow, isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { PaceShare, View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { byOne, dateOf, type Run, runInto, runWithChange, secondsInto } from './clock.ts';
import { flowIn, paceOf } from './flow.ts';
import { landing } from './racing.ts';
import { goTo } from './time.ts';

/** As long as time takes to come to rest where nothing stands still at speed, and at an end of the release. */
const { stopsInSeconds, endsInSeconds } = limits.pictures.changeOfPace;

/** Where a date would be reached in less than this share of that time, the next one is taken. */
const LEAST = 0.6;

/** How many times as long time may take before the date is looked for. The last of them lies a whole round further on. */
const LONGER = [1, 1.5, 2];

/** It never takes longer than this share of the time in which it comes to an end of the release. */
const MOST = 1.5;

/**
 * The run that brings time to rest, from a view on in which it has gone at some speed until now.
 *
 * At speed a picture keeps one hour of the day and one day of the year (D-0190). So time comes to rest at a date on which a
 * picture at rest looks the same, and nothing swings round as it does. How long that takes follows from how far off the
 * date is, because the speed may not jump.
 *
 * `roundsBy` says by which paces the picture shows whatever goes round until now. As a rule that is the speed alone.
 */
export function runToRest(
  known: Known,
  view: View,
  speed: Pace,
  aSecond: number,
  roundsBy: readonly PaceShare[] = byOne(speed, view.date),
): Run {
  const plain = runWithChange(view.date, speed, STILL, aSecond);
  if (isStill(speed) || !plain.change) return plain;
  for (const longer of LONGER) {
    const halves = Math.round(plain.change.halves * longer);
    const whole = { ...plain, pictures: halves, change: { before: speed, halves } };
    // The view is taken there as a run takes it, because that keeps the same ground under the eye.
    const there = goTo(known, view, dateOf(whole, STILL, known.release))?.view;
    if (!there) return plain;
    const rest = landing(known, { ...there, pace: speed, roundsBy });
    const seconds = secondsInto(view.date, rest, speed);
    // Where time has hardly begun to run, half a day may lie too far off.
    if (seconds > MOST * endsInSeconds) return plain;
    if (seconds >= LEAST * stopsInSeconds) return runInto(view.date, speed, rest, seconds, aSecond);
  }
  return plain;
}

/**
 * The run that brings time to rest right on an end of the release, once that is so near that its speed has to go down from
 * here on. Nothing, while there is still some way to go, or while time is on its way to turn round.
 *
 * A flow may slow down toward an end by itself, as it does toward the first instant of everything. So it is not enough that
 * the end is near for the speed of this moment. It has to be near for whoever watches, as well.
 */
export function runIntoEnd(known: Known, view: View, speed: Pace, aSecond: number): Run | undefined {
  const { start, present } = known.release;
  const [way, wanted] = [speed, paceOf(known, view)].map((pace) => Math.sign(compareSpans(pace, STILL)));
  if (!way || wanted !== way) return undefined;
  const end = way < 0 ? start : present;
  const seconds = secondsInto(view.date, end, speed);
  if (seconds <= 0 || seconds > endsInSeconds) return undefined;
  const flow = isByFlow(view.pace) ? flowIn(known, view) : undefined;
  if (flow && Math.abs(secondsBetween(flow, view.date, end)) > endsInSeconds / 2) return undefined;
  return runInto(view.date, speed, end, seconds, aSecond);
}
