import { describe, expect, test } from 'vitest';
import { sightOf } from '../../engine/plan/eye.ts';
import type { LookSeen, Plan, ThingSeen } from '../../engine/plan/plan.ts';
import { BallNumbers } from '../../engine/stages/surface/balls.ts';
import { ballAt, ballWith, markAt, planByHand, SIDE } from './by-hand.ts';

/* The numbers that the balls of a picture are drawn from. */

function numbersOf(plan: Plan): BallNumbers {
  const numbers = new BallNumbers();
  const held = { tile: () => 0, picture: () => 0, climate: () => undefined, look: () => 0 };
  numbers.take(plan, sightOf(plan, [SIDE, SIDE]), held, 1);
  return numbers;
}

/** The names of the things whose balls are drawn, in the order in which they are. */
function drawnOf(plan: Plan): readonly string[] {
  const { balls } = numbersOf(plan);
  const [each, thing] = [balls.bytes / 4 / 256, 17];
  return Array.from({ length: balls.count }, (_, row) => {
    return plan.things[(balls.written[row * each + thing] ?? 0) - 1]?.thing ?? 'nothing';
  });
}

describe('a picture with more balls than there is room for', () => {
  const chosen = 'block:hand/chosen';
  const moons = Array.from({ length: 400 }, (_, at) => ballAt(`moon ${at}`, [0, 0, -at], 0.001 + at / 1e6));
  const things: readonly ThingSeen[] = [...moons, ballAt('chosen', [0, 0, 0], 0.0001)];

  test('shows what it is about, however small that is', () => {
    expect(drawnOf(planByHand({ things, chosen: { thing: chosen, state: 'there' } }))).toContain(chosen);
    const about = 'block:hand/moon 0';
    expect(drawnOf(planByHand({ things, chosen: { thing: chosen, state: 'gone', about } }))).toContain(about);
  });

  test('leaves out the smallest of the others, and keeps the order of the plan', () => {
    const plan = planByHand({ things, chosen: { thing: chosen, state: 'there' } });
    const largest = moons.slice(-255).map(({ thing }) => thing);
    expect(drawnOf(plan)).toEqual([...largest, chosen]);
    expect(numbersOf(plan).isCut).toBe(true);
    expect(numbersOf(planByHand({ things: moons.slice(-256) })).isCut).toBe(false);
  });

  test('counts neither marks nor balls that lie outside of it', () => {
    const others = moons.map(({ thing }, at) =>
      at % 2 ? markAt(thing, [0, 0, 0]) : ballAt(thing, [9, 0, 0], 0.1),
    );
    const plan = planByHand({ things: [...others, ...moons.slice(-256)] });
    expect(drawnOf(plan)).toEqual(moons.slice(-256).map(({ thing }) => thing));
    expect(numbersOf(plan).isCut).toBe(false);
  });
});

describe('the layers on a ball', () => {
  const it = ballAt('it', [0, 0, 0], 0.4);
  const axes = it.ball?.axes ?? [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  const layer = (name: string, now: 'whole' | 'nothing'): LookSeen => {
    return {
      map: 'ground',
      layer: name,
      look: 'ice',
      axes,
      faces: Array.from({ length: 6 }, () => ({ now })),
    };
  };
  const onBall = (layers: readonly LookSeen[]) =>
    numbersOf(planByHand({ things: [ballWith(it, { layers })] }));

  test('all have their place, however many there are', () => {
    const numbers = onBall(Array.from({ length: 40 }, (_, at) => layer(`${at}`, 'whole')));
    expect(numbers.layers.count).toBe(40);
    expect(numbers.isCut).toBe(false);
  });

  test('take no room where they show nothing', () => {
    const numbers = onBall([layer('one', 'nothing'), layer('two', 'whole'), layer('three', 'nothing')]);
    expect(numbers.layers.count).toBe(1);
    expect(numbers.sheets.count).toBe(1);
  });
});

test('a flat survey wins the depth test against its own globe throughout the transition', () => {
  const body = ballAt('ground', [0, 0, 0], 0.4);
  const patch = {
    of: 'block:hand/town',
    on: body.thing,
    axes: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    risen: 1,
    covered: 1,
    under: 0,
    between: [0, 0],
    shown: [-0.2, -0.2, 0.2, 0.2],
    rim: { middle: [0, 0, 0.4], begins: 0.1, ends: 0.2 },
    tiles: [],
  } as const;
  const sent = (lands: Plan['lands']) => {
    const { balls } = numbersOf(planByHand({ things: [body], lands }));
    // The depth of this ball below the ground, word 32 in the surface shader.
    return new Float32Array(balls.written.buffer, balls.written.byteOffset, balls.written.length)[32];
  };
  expect(sent([])).toBe(0);
  expect(sent([{ ...patch, on: 'block:hand/other' }])).toBe(0);
  const flat = sent([patch]);
  expect(flat).toBeGreaterThan(0);
  expect(flat).toBeLessThan(1 / 10000);
  expect(sent([{ ...patch, risen: 0.5, covered: 0.2 }])).toBe(flat);
  const valley = { ...patch, under: 0.125 };
  expect(sent([valley, patch])).toBe(0.125);
  expect(sent([patch, valley])).toBe(0.125);
  expect(patch.under).toBe(0);
});
