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
  /** How many of them the chip is told are lit, while the lamp of the sky stands so high: the sine of its height. */
  const litIn = (theme: Parameters<typeof seenIn>[0], rise: number) => {
    const ball = ballAt('ball', [0, 0, -20], 20);
    const sun = lampAt('sun', [900 * Math.sqrt(1 - rise ** 2), 0, 900 * rise - 20], 1);
    const plan: Plan = {
      ...planByHand({ things: [ball], lamps: [sun] }),
      centre: { thing: ball.thing, stage: 'surface' },
    };
    return numbersOf(seenIn(theme, sightOf(plan, [1280, 720]), plan))[9] as number;
  };
  const falling = Array.from({ length: 61 }, (_, step) => litIn('ink', 0.4 - step / 100));
  expect([falling[0], falling.at(-1)]).toEqual([0, 1]);
  for (const [step, lit] of falling.slice(1).entries()) {
    expect(lit).toBeGreaterThanOrEqual(falling[step] ?? 0);
  }
  // The survey is no theme of ours, and its city has lamps as well.
  expect([litIn('survey', 1), litIn('survey', -1)]).toEqual([0, 1]);
  for (const [name, { lamps }] of Object.entries(PAINTS)) {
    expect(litIn(name as keyof typeof PAINTS, 1), name).toBeCloseTo(lamps[3], 6);
  }
});
