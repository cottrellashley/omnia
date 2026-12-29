import { describe, expect, test } from 'vitest';
import {
  addSpan,
  compareDates,
  inSeconds,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { dateAfter } from '../../contract/time/flowing.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { dateOf, type Run, runWithChange, speedOf } from '../../engine/brain/clock.ts';
import { landing } from '../../engine/brain/racing.ts';
import { runIntoEnd, runToRest } from '../../engine/brain/stopping.ts';
import { goTo } from '../../engine/brain/time.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { flowOver, paceIn, whoseFlow } from '../oracles/flow.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, made } from './known.ts';
import { lotsOf } from './views.ts';

/*
 * How time comes to rest: at a date that looks as the picture did at speed, or right on an end of the release, and without
 * a jump of the speed.
 */

const { stopsInSeconds, endsInSeconds } = limits.pictures.changeOfPace;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));

  const apart = (from: Run['from'], to: Run['from']) => Number(toNanoseconds(spanBetween(from, to)));
  const dateAt = (run: Run, pictures: number) => dateOf({ ...run, pictures }, STILL, known.release);

  test('time that is stopped comes to rest where the picture looks the same, in little more than the usual time', () => {
    const lots = lotsOf(world, 1901n);
    const { start, present } = known.release;
    const count = { landed: 0, 'at the end': 0, 'as usual': 0 };
    for (let at = 0; at < 1500; at += 1) {
      const { away: _, kept: __, ...any } = lots.isSo(3) ? lots.view() : lots.viewOfGround();
      const days = Math.floor(10 ** lots.between(0, 9)) * lots.oneOf([1, -1]);
      const pace: Pace = { days, nanoseconds: 0 };
      const view: View = { ...any, pace };
      const aSecond = lots.oneOf([24, 60, 120]);
      const run = runToRest(known, view, pace, aSecond);
      const words = JSON.stringify([view, aSecond]);
      expect(run.from, words).toEqual(view.date);
      // Where the picture lands from the end of a stop that takes as long as any, or half as long again, or twice.
      const landings = [1, 1.5, 2].map((longer) => {
        const goesOn = (toNanoseconds(pace) * BigInt(1000 * longer * stopsInSeconds)) / 2000n;
        const there = made(goTo(known, view, addSpan(view.date, spanOf(goesOn)))).view;
        return (2 * apart(view.date, landing(known, there))) / Number(toNanoseconds(pace));
      });
      const wanted = landings.find((seconds) => seconds >= 0.6 * stopsInSeconds);
      const { rest, halves = 0 } = run.change ?? {};
      if (wanted === undefined || !rest) {
        // No such date lies ahead, because the release ends before.
        expect([wanted, rest], words).toEqual([undefined, undefined]);
        expect(run, words).toEqual(runWithChange(view.date, pace, STILL, aSecond));
        count['as usual'] += 1;
        continue;
      }
      const seconds = halves / 2 / aSecond;
      expect(Math.abs(seconds - wanted), words).toBeLessThan(0.51 / aSecond);
      expect((2 * apart(view.date, rest)) / Number(toNanoseconds(pace)), words).toBeCloseTo(wanted, 2);
      expect(dateAt(run, halves), words).toEqual(rest);
      // Where time ends within moments anyway, it goes on until then.
      const isAtEnd = compareDates(rest, days < 0 ? start : present) === 0;
      expect(seconds, words).toBeLessThan(isAtEnd ? 1.5 * endsInSeconds : 4 * stopsInSeconds);
      count[isAtEnd ? 'at the end' : 'landed'] += 1;
    }
    for (const [kind, times] of Object.entries(count)) expect(times, kind).toBeGreaterThan(20);
  });

  test('on the way to rest the speed goes down evenly from what it was, and never jumps', () => {
    const lots = lotsOf(world, 1902n);
    let count = 0;
    while (count < 100) {
      const { away: _, kept: __, ...any } = lots.viewOfGround();
      const pace: Pace = { days: Math.floor(10 ** lots.between(1, 5)), nanoseconds: 0 };
      const run = runToRest(known, { ...any, pace }, pace, 60);
      const { halves = 0, rest } = run.change ?? {};
      if (!rest || halves < 20) continue;
      count += 1;
      const aPicture = Number(toNanoseconds(pace)) / 60;
      const steps = Array.from({ length: Math.ceil(halves / 2) }, (_, picture) => {
        return apart(dateAt(run, picture), dateAt(run, picture + 1)) / aPicture;
      });
      // The time that it takes is one of whole halves of a picture, so the first step may be off by as much.
      expect(steps[0]).toBeGreaterThan(1 - 3 / halves);
      expect(steps[0]).toBeLessThan(1 + 1 / halves);
      for (const [at, step] of steps.entries()) {
        const speed = Number(toNanoseconds(speedOf({ ...run, pictures: at }, STILL))) / 60 / aPicture;
        expect(Math.abs(step - speed)).toBeLessThan(3 / halves);
        if (at > 0) expect(step).toBeLessThan(steps[at - 1] as number);
      }
    }
  });

  test('time begins to slow down where that takes it right onto an end of the release, and no sooner', () => {
    const lots = lotsOf(world, 1903n);
    const { start, present } = known.release;
    const count = { near: 0, 'still far': 0 };
    for (let at = 0; at < 400; at += 1) {
      const days = Math.floor(10 ** lots.between(0, 9)) * lots.oneOf([1, -1]);
      const [pace, back]: [Pace, Pace] = [
        { days, nanoseconds: 0 },
        { days: -days, nanoseconds: 0 },
      ];
      const end = days < 0 ? start : present;
      const seconds = lots.between(0.05, 2 * endsInSeconds);
      const whole = addSpan(end, spanOf(BigInt(Math.round((-days * 864e11 * seconds) / 2))));
      // A date may be finer than a nanosecond, and a span as long as this one is not. It comes right onto the end all the same.
      const date = lots.isSo() ? { ...whole, finer: '5259649353' } : whole;
      const view: View = { ...lots.view(), date, pace };
      const run = runIntoEnd(known, view, pace, 60);
      const words = JSON.stringify([view, seconds]);
      // On its way to turn round it does not stay there.
      expect(runIntoEnd(known, { ...view, pace: back }, pace, 60), words).toBeUndefined();
      if (seconds > endsInSeconds) {
        expect(run, words).toBeUndefined();
        count['still far'] += 1;
        continue;
      }
      const { halves = 0, rest } = run?.change ?? {};
      expect(rest, words).toEqual(end);
      expect(Math.abs(halves / 120 - seconds), words).toBeLessThan(0.51 / 60);
      expect(dateAt(run as Run, halves), words).toEqual(end);
      count.near += 1;
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(100);
  });

  test('by a flow it does so only within the last second of that, however slowly the flow goes there by itself', () => {
    const lots = lotsOf(world, 1904n);
    const { start, present } = known.release;
    const count = { near: 0, 'still far': 0, 'slow by itself': 0 };
    for (let at = 0; at < 600; at += 1) {
      const isBack = lots.isSo();
      const end = isBack ? start : present;
      const any: View = { ...lots.view(), date: end, pace: isBack ? 'flow back' : 'flow' };
      const flow = flowOver(world, any);
      const seconds = lots.between(0.05, lots.isSo(3) ? 40 : endsInSeconds);
      const date = dateAfter(flow, end, isBack ? seconds : -seconds);
      const view = { ...any, date };
      if (whoseFlow(world, view) !== whoseFlow(world, any)) continue;
      const speed = paceIn(world, view);
      const run = runIntoEnd(known, view, speed, 60);
      const words = JSON.stringify([view, seconds]);
      const wouldTake = (2 * inSeconds(spanBetween(date, end))) / inSeconds(speed);
      if (seconds > endsInSeconds / 2 + 1e-6 || wouldTake > endsInSeconds + 1e-6) {
        expect(run, words).toBeUndefined();
        count[wouldTake < endsInSeconds + 1e-6 ? 'slow by itself' : 'still far'] += 1;
      } else if (seconds < endsInSeconds / 2 - 1e-6 && wouldTake < endsInSeconds - 1e-6) {
        expect(run?.change?.rest, words).toEqual(end);
        count.near += 1;
      }
    }
    expect(count.near).toBeGreaterThan(50);
    expect(count['still far']).toBeGreaterThan(50);
    expect(count['slow by itself']).toBeGreaterThan(name === 'one' ? 20 : -1);
  });
});
