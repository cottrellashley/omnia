import { type ExactDate, spanBetween, toNanoseconds } from '../../contract/time/dates.ts';
import { isStill, type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { Known } from '../plan/known.ts';
import { dateOf, type Run, runInto, runWithChange } from './clock.ts';
import { landing } from './racing.ts';
import { goTo } from './time.ts';

/** As long as time takes to come to rest where nothing stands still at speed. */
const { stopsInSeconds } = limits.pictures.changeOfPace;

/** Where a date would be reached in less than this share of that time, the next one is taken. */
const LEAST = 0.6;

/** How many times as long time may take before the date is looked for. The last of them lies a whole round further on. */
const LONGER = [1, 1.5, 2];

/**
 * The run that brings time to rest, from a view on in which it has gone at some speed until now.
 *
 * At speed a picture keeps one hour of the day and one day of the year (D-0190). So time comes to rest at a date on which a
 * picture at rest looks the same, and nothing swings round as it does. How long that takes follows from how far off the
 * date is, because the speed may not jump.
 */
export function runToRest(known: Known, view: View, speed: Pace, aSecond: number): Run {
  const plain = runWithChange(view.date, speed, STILL, aSecond);
  if (isStill(speed) || !plain.change) return plain;
  for (const longer of LONGER) {
    const halves = Math.round(plain.change.halves * longer);
    const whole = { ...plain, pictures: halves, change: { before: speed, halves } };
    // The view is taken there as a run takes it, because that keeps the same ground under the eye.
    const there = goTo(known, view, dateOf(whole, STILL, known.release))?.view;
    if (!there) return plain;
    const rest = landing(known, { ...there, pace: speed });
    const seconds = secondsInto(view.date, rest, speed);
    if (seconds >= LEAST * stopsInSeconds) return runInto(view.date, speed, rest, seconds, aSecond);
  }
  return plain;
}

/** How long time takes to come to rest at a date, if its speed goes down evenly. Of a date that lies behind, less than 0. */
function secondsInto(from: ExactDate, rest: ExactDate, speed: Pace): number {
  return (2 * Number(toNanoseconds(spanBetween(from, rest)))) / Number(toNanoseconds(speed));
}
