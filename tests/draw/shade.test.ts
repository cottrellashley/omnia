import { describe, expect, test } from 'vitest';
import type { Plan } from '../../engine/plan/plan.ts';
import {
  keptFor,
  type LampsView,
  numbersOfShade,
  SHADE_BYTES,
  sideFor,
  viewOfLamp,
} from '../../engine/shared/shade.ts';
import { chances } from '../brain/views.ts';

/*
 * The picture that the brightest lamp has of the ground. It is held against rays: whatever the eye sees between two
 * heights has to lie in that picture, and so does whatever may stand between it and the lamp.
 */

const REACH = [16 / 9 / 2, 0.5] as const;
const SIGHT = { reach: REACH, pixels: [1280, 720], perspective: 0, drawn: 1 } as const;
const SIDE = 2048;

type Three = readonly [number, number, number];
const dot = (a: Three, b: Three) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const plus = (a: Three, b: Three, by = 1): Three => [a[0] + by * b[0], a[1] + by * b[1], a[2] + by * b[2]];
const unit = (a: Three): Three => {
  const long = Math.hypot(...a);
  return [a[0] / long, a[1] / long, a[2] / long];
};
const cross = (a: Three, b: Three): Three => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const lots = chances(400n);

/** A ball under an eye that leans back by up to 45 degrees, and a lamp that stands so high over the ground there. */
function randomGround(rise = lots.between(3, 90)) {
  const lean = lots.isSo() ? 45 : lots.between(0, 45);
  const [sine, cosine] = [Math.sin((lean * Math.PI) / 180), Math.cos((lean * Math.PI) / 180)];
  const out: Three = [0, sine, cosine];
  const far = 6.371e6 / 10 ** lots.between(1.5, 4);
  const at: Three = [0 - far * out[0], 0 - far * out[1], 0 - far * out[2]];
  const aside = unit(cross(out, [1, 0.3, 0.2]));
  const other = cross(out, aside);
  const [turn, high] = [lots.between(0, 2 * Math.PI), (rise * Math.PI) / 180];
  const level = plus([0, 0, 0], plus(scaled(aside, Math.cos(turn)), other, Math.sin(turn)));
  const toward = plus(scaled(level, Math.cos(high)), out, Math.sin(high));
  const axes = [aside, other, out] as const;
  const lamp = {
    thing: 'sun',
    watts: 1,
    kelvin: 5800,
    at: plus(at, toward, 23_000 * far),
    radius: 1,
    shows: 0,
    glares: 0,
  };
  // The middle of the picture lies on a hill or in a hollow.
  return { out, far, at, toward, axes, lamp, radius: far * (1 - lots.between(-1e-5, 1e-5)) };
}

function scaled(a: Three, by: number): Three {
  return [a[0] * by, a[1] * by, a[2] * by];
}

function planOf({
  at,
  axes,
  lamp,
  radius,
}: Omit<ReturnType<typeof randomGround>, 'out' | 'far' | 'toward'>): Plan {
  const things = [{ thing: 'ball', at, radius, ball: { axes } }];
  return { centre: { thing: 'ball' }, things, lamps: [lamp], width: 1 } as unknown as Plan;
}

/** Where a place lies in the picture of the lamp, as shares of its width, its height and its depth. */
function inside({ right, up, toward, from, size }: LampsView, place: Three): Three {
  return [
    (dot(place, right as Three) - from[0]) / size[0],
    (dot(place, up as Three) - from[1]) / size[1],
    (dot(place, toward as Three) - from[2]) / size[2],
  ];
}

describe('the picture of the lamp', () => {
  test('holds all that the eye sees between two heights, and all that may stand between that and the lamp', () => {
    for (let round = 0; round < 2000; round += 1) {
      const ground = randomGround();
      const [low, high] = [-lots.between(0, 0.02), lots.between(0, 0.3)];
      const view = viewOfLamp(planOf(ground), SIGHT as never, [low, high], SIDE) as LampsView;
      expect(view).toBeDefined();
      for (let ray = 0; ray < 10; ray += 1) {
        // The eye looks along this line, and meets something at this height over the ground.
        const [x, y] = [lots.between(-REACH[0], REACH[0]), lots.between(-REACH[1], REACH[1])];
        const height = lots.between(low, high);
        const from = plus(ground.at, [0, 0, 0]);
        const [dx, dy] = [x - from[0], y - from[1]];
        const deep = from[2] + Math.sqrt((ground.far + height) ** 2 - dx * dx - dy * dy);
        const place: Three = [x, y, deep];
        for (const share of inside(view, place)) {
          expect(share).toBeGreaterThan(0);
          expect(share).toBeLessThan(1);
        }
        // On the way to the lamp nothing stands any more once the way is higher than the highest.
        const rise = dot(unit(plus(place, from, -1)), ground.toward);
        const above = plus(place, ground.toward, ((high - height) / rise) * lots.share());
        const [across, up, depth] = inside(view, above);
        expect(across).toBeCloseTo(inside(view, place)[0], 6);
        expect(up).toBeCloseTo(inside(view, place)[1], 6);
        expect(depth).toBeLessThan(1);
      }
    }
  });

  test('lies on the ground, and moves over it in whole pixels as the view slides', () => {
    let [compared, whole] = [0, 0];
    for (let round = 0; round < 1000; round += 1) {
      const ground = randomGround(lots.between(10, 80));
      const one = viewOfLamp(planOf(ground), SIGHT as never, [0, 0.1], SIDE) as LampsView;
      // As the view slides a little, all of the ball lies elsewhere in the picture.
      const by: Three = [lots.between(-0.02, 0.02), lots.between(-0.02, 0.02), 0];
      const lamp = { ...ground.lamp, at: plus(ground.lamp.at, by) };
      const other = viewOfLamp(
        planOf({ ...ground, at: plus(ground.at, by), lamp }),
        SIGHT as never,
        [0, 0.1],
        SIDE,
      );
      const sizes = [0, 1].map((axis) => (other?.size[axis] as number) / (one.size[axis] as number));
      if (!other || sizes.some((size) => Math.abs(size - 1) > 1e-6)) continue;
      const place: Three = [0.1, 0.1, 0];
      const [before, after] = [inside(one, place), inside(other, plus(place, by))];
      for (const axis of [0, 1] as const) {
        const pixels = (after[axis] - before[axis]) * SIDE;
        compared += 1;
        if (Math.abs(pixels - Math.round(pixels)) < 0.02) whole += 1;
      }
    }
    // Once in about a width the picture of the lamp is laid down anew, and then it may move by a part of a pixel.
    expect(compared).toBeGreaterThan(1000);
    expect(whole / compared).toBeGreaterThan(0.9);
  });

  test('is not there while the lamp is down, and then its numbers say that nothing throws a shadow', () => {
    for (const rise of [-60, -5, 0, 1.6]) {
      expect(viewOfLamp(planOf(randomGround(rise)), SIGHT as never, [0, 0.1], SIDE)).toBeUndefined();
    }
    const none = numbersOfShade(undefined, SIDE);
    expect(none.byteLength).toBe(SHADE_BYTES);
    expect(none.every((number) => number === 0)).toBe(true);
  });

  test('has 1.6 pixels for each on the longer side of the screen, between 1,024 and 4,096', () => {
    expect(
      [
        [320, 200],
        [1280, 720],
        [2560, 1440],
        [3840, 2160],
      ].map(([x, y]) => sideFor([x as number, y as number])),
    ).toEqual([1024, 2048, 4096, 4096]);
  });

  test('stays as it is while pixels give way, and goes once it is far too large or too small', () => {
    expect([3840, 3584, 3072, 2816].map((asked) => keptFor(asked, 3840))).toEqual([3840, 3840, 3840, 3840]);
    expect(keptFor(2560, 3840)).toBe(2560);
    expect(keptFor(4096, 3840)).toBe(4096);
    expect(keptFor(1024, 1)).toBe(1024);
  });
});
