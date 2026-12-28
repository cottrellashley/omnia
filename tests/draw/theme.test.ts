import { describe, expect, test } from 'vitest';
import { THEMES } from '../../contract/theme.ts';
import { sightOf } from '../../engine/plan/eye.ts';
import type { Ball, Plan, ThingSeen } from '../../engine/plan/plan.ts';
import { seenIn } from '../../engine/shared/theme.ts';
import { ballAt, ballWith, planByHand } from './by-hand.ts';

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
    for (const look of ['sea', 'land', 'ice', 'bare rock', 'red dust', 'sulphur', 'grey ice']) {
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
