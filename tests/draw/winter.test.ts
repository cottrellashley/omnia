import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { COLDER, numberOfSnow, SEASON } from '../../contract/ground-by-date.ts';
import type { GroundAtDate, Plan, Spot } from '../../engine/plan/plan.ts';
import { SNOW_ACROSS } from '../../engine/plan/plan.ts';
import { winterIn } from '../../engine/shared/winter.ts';

/*
 * The numbers of a winter, as the chip is given them. A shader works out from them how much snow and ice lies at a place, by
 * the rule of the globe. So nothing may be left out here on a day on which that rule would show any.
 */

const LEAN = Math.sin((23.44 * Math.PI) / 180);
const RULE = readFileSync(new URL('../../kit/shaders/by-date.wgsl', import.meta.url), 'utf8');
const numberIn = (name: string) => Number(RULE.match(new RegExp(`const ${name} = ([\\d.]+)`))?.[1]);
const pairIn = (name: string) => {
  const [, cos, sin] = RULE.match(new RegExp(`const ${name} = vec2f\\(([\\d.]+), ([\\d.]+)\\)`)) ?? [];
  return [Number(cos), Number(sin)] as const;
};

interface Asked {
  /** The sine that `numberOfSnow` takes, and that of the latitude. */
  readonly snow: number;
  readonly north: number;
  /** How far the year has gone since the lamp went north over the equator. */
  readonly share: number;
  readonly ice?: number;
  readonly evened?: number;
}

/** A plan with no more in it than a winter asks for, seen from straight above the place. */
function planOf({
  snow,
  north,
  share,
  ice = 0,
  evened = 0,
}: Asked): Pick<Plan, 'lands' | 'globes' | 'things'> {
  const lamp = (at: number) => LEAN * Math.sin(2 * Math.PI * at);
  const dated: GroundAtDate = {
    lamp: [1, 0, 0],
    season: [lamp(share), lamp(share - 0.25)],
    evened,
    lit: 0,
    ice,
    sea: 0,
  };
  // The eye looks down along its own z. So the place under it lies that way on the ball, and its pole leans away from there.
  const level = Math.sqrt(1 - north * north);
  const axes = [
    [0, -north, level],
    [1, 0, 0],
    [0, level, north],
  ] as const;
  const numbers = Array.from({ length: SNOW_ACROSS ** 2 }, () => numberOfSnow(snow));
  const at: Spot = [0, 0, -1000];
  return {
    lands: [{ on: 'block:a/ball', snow: { face: 0, squares: 4096, first: [2046, 2046], numbers } }],
    globes: [{ of: 'block:a/ball', dated }],
    things: [{ thing: 'block:a/other' }, { thing: 'block:a/ball', at, radius: 1000, ball: { axes } }],
  } as unknown as Pick<Plan, 'lands' | 'globes' | 'things'>;
}

/** The most of a place that the rule of the shader can make white, wherever its ragged edge lies. */
function whitest({ snow, north, share, ice = 0 }: Asked): number {
  const lamp = (at: number) => LEAN * Math.sin(2 * Math.PI * at);
  const [now, before] = [lamp(share), lamp(share - 0.25)];
  const shares = (['SNOW', 'ICE'] as const).map((what) => {
    const [cos, sin] = pairIn(`${what}_LAGS`);
    const stood = Math.min(1, Math.max(-1, 12 * north)) * (now * cos + before * sin);
    const by = snow + numberIn(`${what}_COLDER`) * ice - stood + 1.3 * numberIn(`${what}_RAGGED`);
    return by + numberIn('EDGE');
  });
  return Math.max(...shares);
}

const wordsOf = (asked: Asked) => {
  const words = winterIn(planOf(asked));
  return { whole: words, broken: new Float32Array(words.buffer, words.byteOffset, words.length) };
};

test('says which ball is white, counted from 1, and hands on its date and its numbers', () => {
  const { whole, broken } = wordsOf({ snow: 0.1, north: 0.8, share: 0.8, ice: 0.25 });
  expect(whole).toHaveLength(72);
  expect([...broken.subarray(24, 27)]).toEqual([0, 0, -1000]);
  expect(whole[27]).toBe(2);
  expect(broken[35]).toBe(0.25);
  expect([...broken.subarray(40, 43)]).toEqual([2046, 2046, 4096]);
  for (const number of broken.subarray(44, 44 + SNOW_ACROSS ** 2)) expect(number).toBeCloseTo(0.55, 2);
});

test('is empty in summer, and never on a day on which any place could be white', () => {
  let [empty, white] = [0, 0];
  for (const snow of [-1, -0.6, -0.3, -0.1, 0, 0.2, 0.39, 0.6]) {
    for (const north of [-0.95, -0.6, -0.05, 0, 0.05, 0.6, 0.95]) {
      for (const ice of [0, 0.5, 1]) {
        for (let day = 0; day < 365; day += 9) {
          const asked = { snow, north, ice, share: day / 365 };
          const isEmpty = wordsOf(asked).whole.every((word) => word === 0);
          if (isEmpty) empty += 1;
          else white += 1;
          if (whitest(asked) > 0.005) expect(isEmpty, JSON.stringify(asked)).toBe(false);
          if (whitest(asked) < -0.12) expect(isEmpty, JSON.stringify(asked)).toBe(true);
        }
      }
    }
  }
  expect(empty).toBeGreaterThan(1000);
  expect(white).toBeGreaterThan(1000);
});

test('is there on every day while years pass too fast to be followed', () => {
  expect(wordsOf({ snow: -0.2, north: 0.8, share: 0.3, evened: 0.5 }).whole[27]).toBe(2);
});

test('is empty where no ground says where snow lies, or while its globe is not there', () => {
  const plan = planOf({ snow: 1, north: 0.8, share: 0.8 });
  const bare = plan.lands.map(({ snow: _, ...land }) => land);
  for (const less of [{ lands: [] }, { lands: bare }, { globes: [] }, { things: [] }]) {
    expect(winterIn({ ...plan, ...less }).every((word) => word === 0)).toBe(true);
  }
});

describe('the shader of the globe', () => {
  test('has the numbers of the contract', () => {
    expect(numberIn('SNOW_COLDER')).toBe(COLDER.snow);
    expect(numberIn('ICE_COLDER')).toBe(COLDER.ice);
    for (const [name, lag] of [
      ['SNOW_LAGS', SEASON.snow],
      ['ICE_LAGS', SEASON.ice],
    ] as const) {
      const [cos, sin] = pairIn(name);
      expect(Math.atan2(sin, cos) / (2 * Math.PI)).toBeCloseTo(lag, 6);
    }
  });
});
