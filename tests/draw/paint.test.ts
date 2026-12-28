import { describe, expect, test } from 'vitest';
import type { Sight } from '../../engine/plan/eye.ts';
import type { Plan, Spot } from '../../engine/plan/plan.ts';
import { paintOn } from '../../engine/shared/paint.ts';
import { ACROSS_WIND, COMES_AGAIN, PATTERNS, type PatternOfPaint } from '../../kit/looks/paint.ts';
import { chances } from '../brain/views.ts';

/*
 * Where the grain of the paint and the strokes of the water lie. They are found anew for every picture, and they have to
 * be where they were. So each test follows some spots of the ground from one picture to the next.
 */

const lots = chances(3400n);
const SIGHT = { pixels: [1280, 720], drawn: 1 } as unknown as Sight;
const ALL: readonly PatternOfPaint[] = Object.values(PATTERNS);
/** The words of 4 bytes that a pattern takes. */
const WORDS = 20;

const dot = (a: Spot, b: Spot) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const plus = (a: Spot, b: Spot, by = 1): Spot => [a[0] + by * b[0], a[1] + by * b[1], a[2] + by * b[2]];
const unit = (a: Spot): Spot => {
  const long = Math.hypot(...a);
  return [a[0] / long, a[1] / long, a[2] / long];
};
const cross = (a: Spot, b: Spot): Spot => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** A view of a globe, and what it takes to find a spot of its ground in the picture. */
interface Ground {
  readonly radius: number;
  /** The way from the middle of the globe to the middle of the picture, along the axes of the globe. */
  readonly out: Spot;
  /** To the right and up in the picture, along the same axes. */
  readonly right: Spot;
  readonly up: Spot;
  readonly width: number;
}

/** A place somewhere on a globe as large as the Earth, from so far up that so many metres show. */
function groundOf(width: number): Ground {
  const out = unit([lots.between(-1, 1), lots.between(-1, 1), lots.between(-1, 1)]);
  const right = unit(cross(out, [0.3, -0.5, 0.8]));
  return { radius: 6.371e6, out, right, up: cross(out, right), width };
}

function planOf({ radius, out, right, up, width }: Ground, beat = 0): Plan {
  // Each axis of the globe, as the picture has it: to the right, up, and toward the eye.
  const axes = [0, 1, 2].map((axis) => [right, up, out].map((way) => way[axis as 0]));
  const ball = { thing: 'globe', at: [0, 0, -radius / width], radius: radius / width, ball: { axes } };
  return { centre: { thing: 'globe' }, things: [ball], width, window: { beat } } as unknown as Plan;
}

/** Where a spot of the ground lies in the picture, in widths from its middle. */
function placeOf({ radius, out, right, up, width }: Ground, spot: Spot): Spot {
  const off = plus(spot, out, -radius);
  return [dot(off, right) / width, dot(off, up) / width, dot(off, out) / width];
}

/** Where a place of the picture lies on a pattern, in steps: in its smaller size, and in its larger one. */
function onPattern(
  numbers: Float32Array,
  which: number,
  place: Spot,
): { smaller: Spot; larger: Spot; gone: number } {
  const at = (word: number) => numbers[which * WORDS + word] as number;
  const turned = [0, 1, 2].map((row) =>
    [0, 1, 2].reduce((sum, way) => sum + at(4 * way + row) * (place[way as 0] ?? 0), 0),
  );
  const spot = (first: number, by: number) => {
    return [0, 1, 2].map((row) => at(first + row) + by * (turned[row] ?? 0)) as unknown as Spot;
  };
  return { smaller: spot(12, 1), larger: spot(16, 0.5), gone: at(15) };
}

/** How far two places on a brick lie apart. It begins again after a few steps. */
function apart(one: Spot, other: Spot): number {
  return Math.max(
    ...one.map((along, axis) => {
      const off = Math.abs(along - (other[axis as 0] ?? 0)) % COMES_AGAIN;
      return Math.min(off, COMES_AGAIN - off);
    }),
  );
}

describe('on the beat', () => {
  /** How far a pattern lies from where it lay as the beat began, in steps along the axes of the brick. */
  function swayed(ground: Ground, which: number, beat: number): Spot {
    const [began, now] = [0, beat].map((at) => {
      return onPattern(paintOn(planOf(ground, at), SIGHT), which, [0.2, -0.3, 0]).smaller;
    }) as [Spot, Spot];
    // The brick begins again, so the shorter way counts.
    return now.map((along, axis) => {
      const off = along - (began[axis as 0] ?? 0);
      return off - COMES_AGAIN * Math.round(off / COMES_AGAIN);
    }) as unknown as Spot;
  }

  test('the grain stands still, and the strokes on water sway', () => {
    const ground = groundOf(3000);
    for (const [which, { sways }] of ALL.entries()) {
      const furthest = Math.max(
        ...[0.1, 0.25, 0.5, 0.75].map((beat) => Math.hypot(...swayed(ground, which, beat))),
      );
      if (sways === undefined) {
        expect(furthest).toBe(0);
        continue;
      }
      expect(furthest).toBeGreaterThan(sways);
      expect(furthest).toBeLessThan(1.04 * sways);
    }
  });

  test('a beat ends as it began, and no step of it is a jump', () => {
    const steps = 144;
    for (const width of [40, 3000, 5e5]) {
      const ground = groundOf(width);
      for (const [which, { sways = 0 }] of ALL.entries()) {
        let before = swayed(ground, which, 0);
        for (let step = 1; step <= steps; step += 1) {
          // Right before its end it is where it was at the beginning.
          const now = swayed(ground, which, step === steps ? 1 - 1e-9 : step / steps);
          const moved = Math.hypot(...plus(now, before, -1));
          expect(moved).toBeLessThan(0.035);
          // It never halts, or somebody would see the water stop.
          if (sways > 0) expect(moved).toBeGreaterThan(0.001);
          before = now;
        }
        expect(Math.hypot(...before)).toBeLessThan(0.001);
      }
    }
  });

  test('the strokes change in their place, and drift by less than a third of a step', () => {
    for (let round = 0; round < 50; round += 1) {
      const ground = groundOf(10 ** lots.between(2, 6));
      for (const [which, { sways, drawnOut = [1, 1] }] of ALL.entries()) {
        if (sways === undefined) continue;
        // Straight up from the ground, pressed together as the pattern is: that way nothing goes along the ground.
        const pressed = (way: Spot) =>
          plus(scaled(way, drawnOut[0]), ACROSS_WIND, (drawnOut[1] - drawnOut[0]) * dot(way, ACROSS_WIND));
        const upward = unit(pressed(ground.out));
        for (const beat of [0.1, 0.25, 0.5, 0.8]) {
          const sway = swayed(ground, which, beat);
          const along = plus(sway, upward, -dot(sway, upward));
          expect(Math.hypot(...along)).toBeLessThan(sways / 2 + 0.001);
        }
      }
    }
  });
});

describe('the paint on the ground', () => {
  test('stays where it lies while the view moves over it', () => {
    for (let round = 0; round < 300; round += 1) {
      const before = groundOf(10 ** lots.between(1, 6));
      const { radius, out, right, up, width } = before;
      const moved = unit(
        plus(plus(out, right, (lots.between(-0.4, 0.4) * width) / radius), up, (0.3 * width) / radius),
      );
      const turned = unit(cross(moved, [0.3, -0.5, 0.8]));
      const after = { ...before, out: moved, right: turned, up: cross(moved, turned) };
      const spot = plus(scaled(moved, radius), right, lots.between(-0.4, 0.4) * width);
      const [one, other] = [paintOn(planOf(before), SIGHT), paintOn(planOf(after), SIGHT)];
      for (const which of ALL.keys()) {
        const [was, is] = [
          onPattern(one, which, placeOf(before, spot)),
          onPattern(other, which, placeOf(after, spot)),
        ];
        expect(apart(was.smaller, is.smaller)).toBeLessThan(0.001);
        expect(apart(was.larger, is.larger)).toBeLessThan(0.001);
      }
    }
  });

  test('shows the same where one of its sizes gives its place to the next', () => {
    for (const [which, { step }] of ALL.entries()) {
      for (const octave of [2, 6, 11, 17]) {
        // From a hair less than a whole octave to a hair more.
        const [closer, further] = [-1e-7, 1e-7].map((by) => 2 ** (octave + by) / step) as [number, number];
        const near = groundOf(closer);
        const far = { ...near, width: further };
        const spot = plus(scaled(near.out, near.radius), near.right, 0.3 * closer);
        const before = onPattern(paintOn(planOf(near), SIGHT), which, placeOf(near, spot));
        const after = onPattern(paintOn(planOf(far), SIGHT), which, placeOf(far, spot));
        expect(before.gone).toBeCloseTo(1, 5);
        expect(after.gone).toBeCloseTo(0, 5);
        expect(apart(before.larger, after.smaller)).toBeLessThan(0.001);
      }
    }
  });

  test('has nearly the same size in every picture', () => {
    for (let round = 0; round < 300; round += 1) {
      const ground = groundOf(10 ** lots.between(1, 6));
      const numbers = paintOn(planOf(ground), SIGHT);
      for (const [which, { step, drawnOut = [1, 1] }] of ALL.entries()) {
        const [here, there] = [0, 0.001].map((aside) => onPattern(numbers, which, [aside, 0, 0]).smaller) as [
          Spot,
          Spot,
        ];
        // So many steps go into the short side of the picture.
        const steps = 1000 * Math.hypot(...plus(there, here, -1));
        expect(steps).toBeGreaterThan((Math.min(...drawnOut) / step) * 0.99);
        expect(steps).toBeLessThan(((2 * Math.max(...drawnOut)) / step) * 1.01);
      }
    }
  });

  test('goes over from size to size in one pattern at a time, and most of the time in none', () => {
    const ground = groundOf(1000);
    const many = 2000;
    let resting = 0;
    let before: readonly number[] | undefined;
    for (let nth = 0; nth <= many; nth += 1) {
      // One doubling of the width after the other.
      const numbers = paintOn(planOf({ ...ground, width: 1000 * 2 ** ((4 * nth) / many) }), SIGHT);
      const gone = ALL.map((_, which) => numbers[which * WORDS + 15] as number);
      const going = gone.filter((share) => share > 0 && share < 1).length;
      expect(going).toBeLessThan(2);
      if (going === 0) resting += 1;
      // Where the next size begins, all of it is there already. Nothing else may leap.
      for (const [which, share] of gone.entries()) {
        const step = share - (before?.[which] ?? share);
        if (step !== -1) expect(Math.abs(step)).toBeLessThan(0.02);
      }
      before = gone;
    }
    expect(resting / many).toBeGreaterThan(0.1);
  });
});

function scaled(a: Spot, by: number): Spot {
  return [a[0] * by, a[1] * by, a[2] * by];
}
