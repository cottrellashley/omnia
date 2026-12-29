import { describe, expect, test } from 'vitest';
import { THEMES } from '../../contract/theme.ts';
import { numbersOf, sightOf } from '../../engine/plan/eye.ts';
import type { Ball, Plan, ThingSeen } from '../../engine/plan/plan.ts';
import { seenIn } from '../../engine/shared/theme.ts';
import { PAINTS } from '../../kit/looks/themes.ts';
import { ballAt, ballWith, lampAt, planByHand } from './by-hand.ts';

/* What a picture is drawn in: ink and colour on ground, and nothing of either on a body that has none. */

/** How far a picture of the middle of a ball has gone over into ink and colour. It is so many radii of the ball wide. */
function drawnOn(
  changes: Partial<Ball>,
  { radii = 0.05, theme = 'ink' as Parameters<typeof seenIn>[0] } = {},
) {
  const ball: ThingSeen = ballWith(ballAt('ball', [0, 0, -1 / radii], 1 / radii), changes);
  const behind = ballWith(ballAt('behind', [0, 0, -1e6], 2000), { look: 'star' });
  const plan: Plan = {
    ...planByHand({ things: [behind, ball] }),
    width: 1e6,
    centre: { thing: ball.thing, stage: 'surface' },
  };
  const { drawn, inked } = seenIn(theme, sightOf(plan, [1280, 720]), plan);
  return { drawn, inked };
}

describe('from close by', () => {
  test('ground is drawn in ink and colour', () => {
    for (const look of [
      'sea',
      'land',
      'ice',
      'bare rock',
      'red dust',
      'sulphur',
      'grey ice',
      'cooling crust',
      'green sea',
    ]) {
      expect(drawnOn({ look }).drawn, look).toBe(1);
      expect(drawnOn({ look }).inked, look).toBeGreaterThan(0);
    }
  });

  test('a body of light, gas or cloud stays as a camera sees it, in every theme', () => {
    for (const look of [
      'star',
      'young star',
      'banded gas',
      'pale gas',
      'blue gas',
      'hazy gas',
      'thick cloud',
      'glowing cloud',
      'white cloud',
    ]) {
      for (const theme of THEMES) expect(drawnOn({ look }, { theme }), look).toEqual({ drawn: 0, inked: 0 });
    }
  });

  test('a body that changes from the one into the other changes with it', () => {
    const change = (gone: number) =>
      drawnOn({ look: 'sea', from: { look: 'star', gone } } as Partial<Ball>).drawn;
    expect([0, 0.25, 1].map(change)).toEqual([0, 0.25, 1]);
  });

  test('the survey has no ink on any ground', () => {
    expect(drawnOn({ look: 'sea' }, { theme: 'survey' })).toEqual({ drawn: 0, inked: 0 });
  });
});

test('from space nothing is drawn in ink, whatever it is', () => {
  for (const look of ['sea', 'star']) expect(drawnOn({ look }, { radii: 3.5 }).drawn, look).toBe(0);
});

test('the lamps on the ground go on as night falls, and in a theme where it is always night they are never off', () => {
  /** What the chip is told while the lamp of the sky stands so high: the sine of its height. */
  const toldIn = (theme: Parameters<typeof seenIn>[0], rise: number) => {
    const ball = ballAt('ball', [0, 0, -20], 20);
    const sun = lampAt('sun', [900 * Math.sqrt(1 - rise ** 2), 0, 900 * rise - 20], 1);
    const plan: Plan = {
      ...planByHand({ things: [ball], lamps: [sun] }),
      centre: { thing: ball.thing, stage: 'surface' },
    };
    const [drawn = 0, , lit = 0, byDay = 0] = numbersOf(
      seenIn(theme, sightOf(plan, [1280, 720]), plan),
    ).slice(7);
    return { drawn, lit, byDay };
  };
  const falling = Array.from({ length: 61 }, (_, step) => toldIn('ink', 0.4 - step / 100).lit);
  expect([falling[0], falling.at(-1)]).toEqual([0, 1]);
  for (const [step, lit] of falling.slice(1).entries()) {
    expect(lit).toBeGreaterThanOrEqual(falling[step] ?? 0);
  }
  // The survey is no theme of ours, and its city has lamps as well. None of them is lit by day.
  expect([toldIn('survey', 1).lit, toldIn('survey', -1).lit]).toEqual([0, 1]);
  expect(toldIn('survey', 1).byDay).toBe(0);
  for (const [name, { lamps }] of Object.entries(PAINTS)) {
    expect(toldIn(name as keyof typeof PAINTS, 1).lit, name).toBeCloseTo(lamps[3], 6);
    // A picture from above has the lamps of its towns lit by day in the same themes, as far as it is drawn in them.
    for (const rise of [1, -1]) {
      const { drawn, byDay } = toldIn(name as keyof typeof PAINTS, rise);
      expect(drawn).toBeGreaterThan(0.5);
      expect(byDay, name).toBeCloseTo(drawn * lamps[3], 6);
    }
  }
});
