import { describe, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { DAY, HAND, midnight, near, viewOf } from './by-hand.ts';
import { shownInFront } from './front.ts';

/*
 * The young lies 100 m to the left of the star and stands upright. An eye that looks from longitude 0 has the star
 * between itself and the young, and one that looks from longitude 180 has it behind.
 */
describe('What stands in front of the chosen thing', () => {
  const star = (width: number, longitude: number, rest?: Partial<View>) => {
    return shownInFront(HAND, viewOf('young', width, { stars: [longitude, 0] }, rest), 'block:hand/star');
  };

  test('shows whole up to one width in front, and is gone from four on', () => {
    expect([400, 100, 50, 25, 10].map((width) => star(width, 0))).toEqual(near([1, 1, 0.5, 0, 0]));
  });

  test('goes clear gently, by doublings', () => {
    // A quarter of the way: 3/16 - 2/64 is gone.
    expect(star(100 / Math.SQRT2, 0)).toBeCloseTo(1 - 5 / 32, 10);
  });

  test('shows whole beside the chosen thing and behind it', () => {
    expect([100, 25, 1].flatMap((width) => [star(width, 90), star(width, 180)])).toEqual([1, 1, 1, 1, 1, 1]);
  });

  test('is told from the pin, and not from the middle of the picture', () => {
    // The click left the young a whole width behind the middle. How it lies to the star is the same.
    const away: View['away'] = { since: 50, by: [0, 0, -1], turned: 0 };
    expect(star(50, 0, { away })).toBeCloseTo(0.5, 10);
  });

  test('counts from the thing itself, also where that lies on the ground', () => {
    // The planet lies straight under its town, on every date.
    for (const day of [1, 2, 3]) {
      const view = viewOf('town', 0.01, { stars: [0, 0], ground: [0, 0] }, { date: midnight(day) });
      expect(shownInFront(HAND, view, 'block:hand/planet')).toBe(1);
    }
    expect(shownInFront(HAND, viewOf('town', 0.01, undefined, { date: DAY }), 'block:hand/town')).toBe(1);
  });
});

test('A planet never jumps in or out of sight while its moon goes round behind it', () => {
  const world = tinyWorld('two');
  // The moon is there 100 million years ago. It goes round once in 4.9 days, and the eye looks level with its way.
  const LONG_AGO = -36_525_000_000;
  const steps = 98;
  const shares = Array.from({ length: steps + 1 }, (_, step) => {
    const hours = 1.2 * step;
    const date = {
      day: LONG_AGO + Math.floor(hours / 24),
      nanoseconds: Math.round((hours % 24) * 3600) * 1e9,
    };
    const view = viewOf('young', 1.9e7, { stars: [20, 0] }, { chosen: 'block:two/месяц', date });
    return shownInFront(world, view, 'block:two/सूखा');
  });
  const steepest = Math.max(...shares.slice(1).map((share, at) => Math.abs(share - (shares[at] ?? 0))));
  expect([Math.min(...shares), Math.max(...shares)]).toEqual([0, 1]);
  expect(steepest).toBeLessThan(0.2);
});
