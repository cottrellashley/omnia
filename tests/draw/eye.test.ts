import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { boxRound, numbersOf, type Sight, sightOf } from '../../engine/plan/eye.ts';
import type { Plan, Spot } from '../../engine/plan/plan.ts';
import { randomWholes } from '../random.ts';

/** The flat view, one that has nearly flattened, and the full perspective of space. */
const LENSES = [0, 0.05, 0.83] as const;

const looking = (perspective: number): Sight => {
  return { reach: [0.8, 0.5], pixels: [1280, 800], perspective, drawn: 0 };
};

/** Numbers from `from` to `to`, the same on every run. */
function numbers(seed: bigint): (from: number, to: number) => number {
  const whole = randomWholes(seed);
  return (from, to) => from + ((to - from) * whole(0, 1_000_001)) / 1_000_000;
}

describe.each(LENSES)('with a perspective of %d', (perspective) => {
  const eye = looking(perspective);

  test('what is nearer has the greater depth, and a depth tells how near it was', () => {
    const [middle, grows] = numbersOf(eye).slice(4, 6) as unknown as [number, number];
    const deep = (toward: number) => (middle + grows * toward) / (1 - perspective * toward);
    // The eye stands before the picture, and what is told apart ends 32 widths behind it.
    const nearest = Math.min(16, 0.98 / perspective);
    const between = numbers(7n);
    for (let step = 0; step < 2000; step += 1) {
      const [one, other] = [between(-31, nearest), between(-31, nearest)];
      const [near, far] = [Math.max(one, other), Math.min(one, other)];
      if (near - far < 1e-4) continue;
      expect(deep(near)).toBeGreaterThan(deep(far));
      expect(deep(far)).toBeGreaterThan(0);
      if (perspective === 0) expect(deep(near)).toBeLessThanOrEqual(1);
      expect((deep(near) - middle) / (grows + perspective * deep(near))).toBeCloseTo(near, 4);
    }
  });

  test('the box round a ball holds all of it, and is no larger than that', () => {
    const between = numbers(11n);
    let whole = 0;
    for (let ball = 0; ball < 200; ball += 1) {
      const radius = 10 ** between(-2, 0.3);
      const middle: Spot = [between(-1, 1), between(-1, 1), between(-6, 1)];
      const box = boxRound(middle, radius, eye);
      const drawn = pointsOf(middle, radius, between)
        .map(([right, up, toward]) => ({ right, up, away: 1 - perspective * toward }))
        .filter(({ away }) => away > 0.001)
        .map(({ right, up, away }) => [right / away, up / away] as const)
        .filter(([right, up]) => Math.abs(right) < eye.reach[0] && Math.abs(up) < eye.reach[1]);
      if (!box) {
        expect(drawn).toEqual([]);
        continue;
      }
      if (drawn.length === 0) continue;
      const across = drawn.map(([right]) => right);
      const high = drawn.map(([, up]) => up);
      const shown = [Math.min(...across), Math.min(...high), Math.max(...across), Math.max(...high)] as const;
      const outside = [box[0] - shown[0], box[1] - shown[1], shown[2] - box[2], shown[3] - box[3]];
      expect(Math.max(...outside)).toBeLessThan(1e-9);
      const isCut = box.some((side, at) => Math.abs(side) >= (eye.reach[at % 2] as number));
      if (isCut) continue;
      whole += 1;
      expect(Math.min(...outside)).toBeGreaterThan(-0.03 * (box[2] - box[0]));
    }
    expect(whole).toBeGreaterThan(20);
  });
});

describe('the change to ink and colour', () => {
  const [ball, far] = ['block:planted/ball', 'block:planted/far'] as unknown as readonly [Id, Id];

  /** How far it has gone in a picture so many radii of the ball wide. */
  function drawnAt(width: number, centre: Id = ball): number {
    const things = [
      { thing: far, radius: 400, ball: { look: 'star' } },
      { thing: ball, radius: 1 / width, ball: { look: 'sea' } },
    ];
    const plan = { window: { across: 1280, down: 720 }, centre: { thing: centre, stage: 'surface' }, things };
    return sightOf(plan as unknown as Plan, [1280, 720]).drawn;
  }

  test('has not begun where a picture is 0.3 radii wide or more, and is done from 0.1 radii on', () => {
    expect([1000, 3, 0.31, 0.3].map((width) => drawnAt(width))).toEqual([0, 0, 0, 0]);
    expect([0.0999, 0.05, 1e-6].map((width) => drawnAt(width))).toEqual([1, 1, 1]);
  });

  test('goes by doublings, so it is half of the way where the width has halved half as often', () => {
    expect(drawnAt(Math.sqrt(0.3 * 0.1))).toBeCloseTo(0.5, 9);
    const steps = Array.from({ length: 50 }, (_, step) => drawnAt(0.3 * 3 ** (-step / 49)));
    for (const [step, gone] of steps.slice(1).entries()) expect(gone).toBeGreaterThan(steps[step] as number);
  });

  test('goes by the ball in the middle alone, and not by a large one behind it', () => {
    expect(drawnAt(3)).toBe(0);
    expect(drawnAt(3, 'block:planted/nothing' as unknown as Id)).toBe(0);
  });
});

/** Points all over a ball. */
function pointsOf(middle: Spot, radius: number, between: (from: number, to: number) => number): Spot[] {
  return Array.from({ length: 2000 }, () => {
    const [turn, high] = [between(0, 2 * Math.PI), between(-1, 1)];
    const flat = Math.sqrt(1 - high * high);
    const way = [flat * Math.cos(turn), flat * Math.sin(turn), high] as const;
    return [middle[0] + radius * way[0], middle[1] + radius * way[1], middle[2] + radius * way[2]] as const;
  });
}
