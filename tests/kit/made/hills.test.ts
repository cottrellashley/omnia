import { describe, expect, test } from 'vitest';
import { ACROSS_HEIGHTS, apartAt, ROUND_IT, SQUARES, stepUp } from '../../../contract/heights.ts';
import { CELL } from '../../../contract/made.ts';
import type { Tile } from '../../../contract/tiles.ts';
import type { KindOfGround, TypicalGround } from '../../../contract/typical.ts';
import type { AtCorners, SurfaceHere } from '../../../kit/templates/typical/here.ts';
import { boundsOf, finestStepOf, hillsOf } from '../../../kit/templates/typical/hills.ts';
import { heightsMade } from '../../../kit/templates/typical/page.ts';
import { cosmos } from '../../content/sky.ts';
import { randomWholes } from '../../random.ts';
import { ground, LAND, RADIUS, RULES } from './rules.ts';

const EARTH = cosmos.typicalGrounds[0] as TypicalGround;
const wholes = randomWholes(8n);
const random = (from: number, to: number) => from + ((to - from) * wholes(0, 1e9)) / 1e9;

/** A place on a globe, in metres from its middle. */
function anywhere(radius: number): readonly [x: number, y: number, z: number] {
  for (;;) {
    const [x, y, z] = [random(-1, 1), random(-1, 1), random(-1, 1)];
    const length = Math.hypot(x, y, z);
    if (length > 0.1 && length < 1)
      return [(radius * x) / length, (radius * y) / length, (radius * z) / length];
  }
}

describe.for([
  ['made-up rules', RULES, RADIUS],
  ['the rules of the Earth', EARTH, 6_371_000],
] as const)('by %s', ([, rules, radius]) => {
  const [lowest, highest] = boundsOf(rules);

  test('no hill of any kind leaves the bounds that the whole ground is given', () => {
    for (const which of rules.kinds.keys()) {
      const high = hillsOf(rules, which);
      for (let many = 0; many < 4_000; many += 1) {
        const height = high(...anywhere(radius));
        expect(height).toBeGreaterThanOrEqual(lowest);
        expect(height).toBeLessThanOrEqual(highest);
      }
    }
  });

  test('whoever tells fewer places leaves out the small waves, and the ground does not sink by it', () => {
    for (const [which, { waves, name }] of rules.kinds.entries()) {
      const tallest = waves.reduce((sum, { high }) => sum + high, 0);
      if (tallest === 0) continue;
      const mean = (apart: number) => {
        const high = hillsOf(rules, which, apart);
        let sum = 0;
        for (const place of places) sum += high(...place);
        return sum / places.length;
      };
      const places = Array.from({ length: 6_000 }, () => anywhere(radius));
      const whole = mean(0);
      for (const apart of [10, 100, 1_000, 1e6]) {
        expect(Math.abs(mean(apart) - whole), `${name}, by places ${apart} m apart`).toBeLessThan(
          0.03 * tallest,
        );
      }
    }
  });

  test('the finest heights tell every wave in full', () => {
    const step = finestStepOf(rules);
    for (const which of rules.kinds.keys()) {
      const [told, whole] = [hillsOf(rules, which, step), hillsOf(rules, which)];
      for (let many = 0; many < 500; many += 1) {
        const place = anywhere(radius);
        expect(told(...place)).toBe(whole(...place));
      }
    }
  });
});

const [ON_THE_LEFT, ON_THE_RIGHT] = [LAND, { ...LAND, kinds: LAND.kinds.map(turnedRound) }];

/** What lies in the right corners of a piece comes to lie in its left ones. */
function turnedRound([which, a, b, c, d]: AtCorners): AtCorners {
  return [which, b, a, d, c];
}

function heightsOf(on: SurfaceHere, tile: Tile) {
  const { step, lowest, numbers } = heightsMade(ground({ surfaces: [on] }), tile);
  return (column: number, row: number) =>
    step * (lowest + (numbers[row * ACROSS_HEIGHTS + column] as number));
}

test('two tiles side by side in one piece tell the heights that they share alike', () => {
  for (const level of [9, 12, 15]) {
    const tile = { face: 2, level, x: 2 ** (level - 1) + 2, y: 2 ** (level - 2) };
    const one = heightsOf(LAND, tile);
    const right = heightsOf(LAND, { ...tile, x: tile.x + 1 });
    const above = heightsOf(LAND, { ...tile, y: tile.y + 1 });
    // Each tells one place more than it has on every side.
    for (let along = 0; along < ACROSS_HEIGHTS; along += 1) {
      for (let over = -ROUND_IT; over <= ROUND_IT; over += 1) {
        const edge = SQUARES + ROUND_IT + over;
        expect(one(edge, along)).toBe(right(edge - SQUARES, along));
        expect(one(along, ROUND_IT - over)).toBe(above(along, SQUARES + ROUND_IT - over));
      }
    }
  }
});

test('where one piece ends and the next begins, the ground of both lies at one height', () => {
  for (const level of [9, 12, 15]) {
    const many = 2 ** (level - CELL);
    const last = { face: 2, level, x: 130 * many - 1, y: 40 * many };
    const [one, next] = [heightsOf(ON_THE_LEFT, last), heightsOf(ON_THE_RIGHT, { ...last, x: last.x + 1 })];
    for (let row = 0; row < ACROSS_HEIGHTS; row += 1) {
      expect(Math.abs(one(SQUARES + ROUND_IT, row) - next(ROUND_IT, row))).toBeLessThanOrEqual(
        1.001 * stepUp(RADIUS, level),
      );
    }
  }
});

test('the heights of one level stray from those of the next by no more than the waves that only that can tell', () => {
  const { waves } = RULES.kinds[1] as KindOfGround;
  const all = ground({ surfaces: [{ ...LAND, kinds: [[1, 255, 255, 255, 255]] }] });
  for (const level of [8, 9, 10, 11, 12, 13]) {
    const coarse = { face: 1, level, x: 5, y: 9 };
    const [one, two] = [
      heightsMade(all, coarse),
      heightsMade(all, { face: 1, level: level + 1, x: 10, y: 18 }),
    ];
    const read = ({ step, lowest, numbers }: typeof one, column: number, row: number) => {
      const from = (SQUARES - row + ROUND_IT) * ACROSS_HEIGHTS + column + ROUND_IT;
      return step * (lowest + (numbers[from] as number));
    };
    const apart = apartAt(RADIUS, level);
    const lost = waves.filter(({ across }) => across / 1.7 < 4 * apart);
    const most = lost.reduce((sum, { high }) => sum + 1.8 * high, 0) + 2 * (one.step + two.step);
    for (let row = 0; row <= SQUARES / 2; row += 1) {
      for (let column = 0; column <= SQUARES / 2; column += 1) {
        const away = Math.abs(read(one, column, row) - read(two, 2 * column, 2 * row));
        expect(away, `level ${level}, at ${column}, ${row}`).toBeLessThanOrEqual(most);
      }
    }
  }
});
