import { describe, expect, test } from 'vitest';
import {
  depthAt,
  drawnAt,
  type Extent,
  horizonOf,
  toEyeFrom,
  widthAt,
} from '../../engine/brain/perspective.ts';
import { halvesOf, isCircleInPicture, isInPicture, isSignInPicture } from '../../engine/brain/shares.ts';
import type { Vector } from '../../engine/brain/vectors.ts';
import { highOver, inFull } from '../../engine/brain/widths.ts';
import { LINE, LINE_ENDS, SIGN, type Spot } from '../../engine/plan/plan.ts';
import { besidePicture, depthOfBall } from '../oracles/balls.ts';
import { chances, WINDOW } from './views.ts';

/*
 * The sums that perspective needs, each held against a search or against what it is meant to say. They are done in widths of
 * the picture, so a picture is 1 wide here.
 */

const HALVES = halvesOf(WINDOW);
const [ASIDE, ABOVE] = HALVES;

const lots = chances(1_400n);

/** Some perspective: none, as much as there is in space, or anything between the two. */
function randomDepth(): number {
  return lots.oneOf([0, inFull(), lots.between(0, inFull())]);
}

/** A place anywhere round the picture and the eye, some a little further off than the middle and some very far. */
function randomPlace(): Vector {
  const far = 10 ** lots.between(-2, 3);
  return [lots.between(-far, far), lots.between(-far, far), lots.between(-far, Math.min(far, 3))];
}

function randomWay(): Vector {
  const [up, turn] = [lots.between(-1, 1), lots.between(0, 2 * Math.PI)];
  const round = Math.sqrt(1 - up * up);
  return [round * Math.cos(turn), round * Math.sin(turn), up];
}

describe('The width at a ball', () => {
  /** How far the eye is from a place, in widths. */
  const farFromEye = ({ perspective }: Extent, [right, up, toward]: Vector) => {
    return Math.hypot(right, up, 1 / perspective - toward);
  };

  test('is that of a view which looks straight at it from as far away', () => {
    for (let round = 0; round < 20_000; round += 1) {
      const extent = { width: 1, perspective: lots.oneOf([inFull(), lots.between(1e-3, inFull())]) };
      const middle = randomPlace();
      const far = farFromEye(extent, middle);
      const radius = far * Math.min(1, 10 ** lots.between(-4, 0.2));
      const width = widthAt(extent, middle, radius);
      // The eye of such a view stands so far before the place in its middle, and that lies so high over the middle of the ball.
      const words = `${JSON.stringify({ extent, middle, radius })}`;
      expect((width / extent.perspective + highOver(radius, width)) / far, words).toBeCloseTo(1, 9);
      expect(width > 1e-9 * far, words).toBe(far > radius * (1 + 1e-9));
    }
  });

  test('is that of the picture where it is flat, and comes to the same as it goes flat', () => {
    for (let round = 0; round < 1_000; round += 1) {
      const [middle, radius] = [randomPlace(), 10 ** lots.between(-3, 3)];
      expect(widthAt({ width: 1, perspective: 0 }, middle, radius)).toBe(1);
      const almost = widthAt({ width: 1, perspective: 1e-9 }, middle, radius);
      expect(Math.abs(almost - 1)).toBeLessThan(1e-9 * (Math.hypot(...middle) + radius) * 2);
    }
  });
});

test('a ball is in the picture where the search finds a part of it there', () => {
  const count = { in: 0, out: 0 };
  for (let round = 0; round < 10_000; round += 1) {
    const [at, perspective] = [randomPlace() as Spot, randomDepth()];
    const beside = besidePicture(at, perspective, HALVES);
    const words = JSON.stringify({ at, perspective });
    if (beside < 1e-9) {
      expect(isInPicture(at, 0, HALVES, perspective) || beside > 0, words).toBe(true);
      count.in += 1;
      continue;
    }
    expect(isInPicture(at, beside * (1 + 1e-6), HALVES, perspective), words).toBe(true);
    expect(isInPicture(at, beside * (1 - 1e-6), HALVES, perspective), words).toBe(false);
    count.out += 1;
  }
  expect(Math.min(count.in, count.out)).toBeGreaterThan(300);
});

test('a sign is in the picture by where its middle is drawn, however far off that lies', () => {
  const deep = inFull();
  // Twice as far from the eye as the middle of the picture, so it is drawn half as far from it.
  const further = -1 / deep;
  const [last, first] = [2 * (ASIDE + SIGN) * 0.999, 2 * (ASIDE + SIGN) * 1.001];
  expect([last, first].map((right) => isSignInPicture([right, 0, further], HALVES, deep))).toEqual([
    true,
    false,
  ]);
  expect([last, first].map((right) => isSignInPicture([right / 2, 0, further], HALVES, 0))).toEqual([
    true,
    false,
  ]);
  // What lies beside the eye, or behind it, is drawn nowhere.
  expect(isSignInPicture([0, 0, 1 / deep], HALVES, deep)).toBe(false);
  expect(isSignInPicture([0, 0, 2 / deep], HALVES, deep)).toBe(false);
});

test('no orbit is left out of a picture that it crosses, and one is only where all of it lies beyond an edge', () => {
  const count = { crosses: 0, left: 0 };
  for (let round = 0; round < 4_000; round += 1) {
    const [at, perspective] = [randomPlace(), randomDepth()];
    const [out, along] = [randomWay(), randomWay()].map((way) => {
      const size = 10 ** lots.between(-1.5, 2);
      return way.map((part) => part * size) as unknown as Spot;
    }) as [Spot, Spot];
    const places = Array.from({ length: 720 }, (_, step): Vector => {
      const angle = (step / 360) * Math.PI;
      const [cos, sin] = [Math.cos(angle) - 1, Math.sin(angle)];
      return [0, 1, 2].map((axis) => {
        return (at[axis] ?? 0) + cos * (out[axis] ?? 0) + sin * (along[axis] ?? 0);
      }) as unknown as Vector;
    });
    // So much of the picture lies between a place and each of the four edges, as far off as that place is.
    const inside = places.map(([right, up, toward]) => {
      const wide = 1 - perspective * toward;
      return [ASIDE * wide - right, ASIDE * wide + right, ABOVE * wide - up, ABOVE * wide + up, wide];
    });
    const words = JSON.stringify({ at, out, along, perspective });
    const isKept = isCircleInPicture(at as Spot, out, along, HALVES, perspective);
    if (inside.some((room) => room.every((left) => left > 0) && (room[4] ?? 0) >= LINE_ENDS)) {
      expect(isKept, words).toBe(true);
      count.crosses += 1;
    }
    if (isKept) continue;
    const most = [0, 1, 2, 3, 4].map((edge) => Math.max(...inside.map((room) => room[edge] ?? 0)));
    expect(most.slice(0, 4).some((room) => room < 1e-9) || (most[4] ?? 0) < LINE_ENDS, words).toBe(true);
    count.left += 1;
  }
  expect(Math.min(count.crosses, count.left)).toBeGreaterThan(500);
});

test('the line of an orbit is in the picture as soon as its edge is, and not only once its middle is', () => {
  for (const perspective of [0, inFull()]) {
    // It lies twice as far from the eye as the middle of the picture where there is any depth.
    const [away, wide] = perspective === 0 ? [0, 1] : [-1 / perspective, 2];
    const isKept = [0.9, 1.1].map((lines) => {
      const nearest = wide * (ASIDE + lines * LINE);
      return isCircleInPicture([nearest, 0, away], [-1, 0, 0], [0, 1, 0], HALVES, perspective);
    });
    expect(isKept).toEqual([true, false]);
  }
});

test('a ball lies as deep where it is drawn as the search along the line of sight finds', () => {
  const count = { on: 0, beside: 0 };
  for (let round = 0; round < 10_000; round += 1) {
    const [middle, perspective] = [randomPlace(), randomDepth()];
    const radius = 10 ** lots.between(-2, 2);
    const drawn = drawnAt({ width: 1, perspective }, middle);
    // Somewhere on the disc that it is drawn as, or a little beside it.
    const wide = 1 - perspective * middle[2];
    const [aside, above] = [lots.between(-1.2, 1.2), lots.between(-1.2, 1.2)].map((share) => {
      return (share * radius) / Math.max(wide, 0.1);
    }) as [number, number];
    const spot = [(drawn?.[0] ?? 0) + aside, (drawn?.[1] ?? 0) + above] as const;
    const found = depthOfBall(spot, middle, radius, perspective);
    const said = depthAt({ width: 1, perspective }, spot, middle, radius);
    const words = JSON.stringify({ middle, radius, perspective, spot });
    if (found === undefined || said === undefined) {
      // At the very edge of the disc the two may differ by their last digits.
      const [smaller, larger] = [0.999_999, 1.000_001].map((times) => {
        return depthOfBall(spot, middle, radius * times, perspective);
      });
      if (found !== said) expect(smaller === undefined && larger !== undefined, words).toBe(true);
      count.beside += 1;
      continue;
    }
    const far = Math.hypot(...middle) + radius;
    expect(Math.abs(said - found) / far, words).toBeLessThan(1e-5);
    count.on += 1;
  }
  expect(Math.min(count.on, count.beside)).toBeGreaterThan(1_000);
});

test('the eye sees a ball as far as its horizon', () => {
  const count = { seen: 0, hidden: 0 };
  for (let round = 0; round < 10_000; round += 1) {
    const [middle, perspective] = [randomPlace(), randomDepth()];
    const extent = { width: 1, perspective };
    const fromEye = perspective > 0 ? Math.hypot(middle[0], middle[1], 1 / perspective - middle[2]) : 1e3;
    const radius = fromEye * 10 ** lots.between(-3, -0.01);
    const way = randomWay();
    const place = middle.map((part, axis) => part + radius * (way[axis] ?? 0)) as unknown as Vector;
    const { along, least } = horizonOf(extent, middle, radius);
    const over = way[0] * along[0] + way[1] * along[1] + way[2] * along[2] - least;
    // A place is seen where the way from it to the eye goes up from the ground there.
    const toEye = toEyeFrom(extent, place);
    const rises = way[0] * toEye[0] + way[1] * toEye[1] + way[2] * toEye[2];
    if (Math.abs(over) < 1e-9 || Math.abs(rises) < 1e-9) continue;
    expect(over > 0, JSON.stringify({ middle, radius, perspective, way })).toBe(rises > 0);
    count[over > 0 ? 'seen' : 'hidden'] += 1;
  }
  expect(Math.min(count.seen, count.hidden)).toBeGreaterThan(1_000);
});
