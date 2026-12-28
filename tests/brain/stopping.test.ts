import { describe, expect, test } from 'vitest';
import { addSpan, spanBetween, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { type Pace, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { dateOf, type Run, runWithChange, speedOf } from '../../engine/brain/clock.ts';
import { landing } from '../../engine/brain/racing.ts';
import { runToRest } from '../../engine/brain/stopping.ts';
import { goTo } from '../../engine/brain/time.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, knownIn, made } from './known.ts';
import { lotsOf } from './views.ts';

/* How time comes to rest: at a date that looks as the picture did at speed, and without a jump of the speed. */

const { stopsInSeconds } = limits.pictures.changeOfPace;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));

  const apart = (from: Run['from'], to: Run['from']) => Number(toNanoseconds(spanBetween(from, to)));
  const dateAt = (run: Run, pictures: number) => dateOf({ ...run, pictures }, STILL, known.release);

  test('time that is stopped comes to rest where the picture looks the same, in little more than the usual time', () => {
    const lots = lotsOf(world, 1901n);
    const count = { landed: 0, 'as usual': 0 };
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
      const inSeconds = [1, 1.5, 2].map((longer) => {
        const goesOn = (toNanoseconds(pace) * BigInt(1000 * longer * stopsInSeconds)) / 2000n;
        const there = made(goTo(known, view, addSpan(view.date, spanOf(goesOn)))).view;
        return (2 * apart(view.date, landing(known, there))) / Number(toNanoseconds(pace));
      });
      const wanted = inSeconds.find((seconds) => seconds >= 0.6 * stopsInSeconds);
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
      expect(seconds, words).toBeLessThan(4 * stopsInSeconds);
      expect(dateAt(run, halves), words).toEqual(rest);
      count.landed += 1;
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
});
