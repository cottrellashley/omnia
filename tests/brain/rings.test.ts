import { describe, expect, test } from 'vitest';
import type { Outside, SwarmOutside } from '../../contract/outside.ts';
import type { Phase } from '../../contract/parts.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { fullnessOf, ringsIn } from '../../engine/brain/rings.ts';
import type { Here } from '../../engine/brain/round.ts';
import type { Stand } from '../../engine/brain/stand.ts';
import { UPRIGHT, type Vector } from '../../engine/brain/vectors.ts';
import { inFull } from '../../engine/brain/widths.ts';
import type { RingSeen } from '../../engine/plan/rings.ts';
import { randomWholes } from '../random.ts';

/* The rings of a picture: which swarms are rings, how much light they stop, and which of them a picture is told. */

const DAY_0: ExactDate = { day: 0, nanoseconds: 0 };
const ALWAYS = { start: { date: { day: -1000, nanoseconds: 0 } } } as SwarmOutside['life'];

const RUBBLE: SwarmOutside = {
  name: 'rubble',
  look: 'ice rings',
  material: 'ice',
  seed: 7,
  count: 200_000,
  greatest: 20_000,
  each: { radius: { least: 0.5, most: 5 } },
  spread: { disc: { radius: 4000, hole: 2000, thick: 1 } },
};

/** A ball with some swarms round it, as the brain holds it. It is 1,000 m in radius, and is in full view. */
function hereWith(swarms: readonly SwarmOutside[], more: Partial<Here> = {}): Here {
  const outside = { id: 'block:hand/ball', life: ALWAYS, swarms } as unknown as Outside;
  const phase: Phase = { radius: 1000, look: 'pale gas', material: 'gas', surface: 'stable' };
  const seen = { width: 9000, widthRound: 9000, share: 1, out: 1, shown: 1, whirl: 0, alive: 1 };
  const at: Vector = [0, 0, 0];
  return {
    outside,
    fixed: { axes: UPRIGHT, distance: 0 },
    at,
    ball: { phase, share: 1, radius: 1000, flat: 0 },
    ...seen,
    ...more,
  };
}

/** An eye that looks along y. What lies along x is to its right, and what lies along z above. */
const EYE = [
  [1, 0, 0],
  [0, 0, 1],
  [0, -1, 0],
] as const;

function standAt(width = 9000, perspective = inFull()): Stand {
  return { eye: EYE, width, perspective } as unknown as Stand;
}

function ringsOf(swarm: Partial<SwarmOutside>, date = DAY_0): readonly RingSeen[] {
  const [seen] = ringsIn([hereWith([{ ...RUBBLE, ...swarm }])], standAt(), date, [0.5, 0.5]);
  return seen?.rings ?? [];
}

/** How much a swarm covers together, one member after the other, as D-0120 says how great each of them is. */
function coveredBy({ count, greatest = 1, each }: SwarmOutside): number {
  const { least, most } = each.radius ?? { least: 0, most: 0 };
  const power = Math.log(least / most) / Math.log(1 + (count - 1) / greatest);
  let sum = 0;
  for (let rank = 0; rank < count; rank += 1) sum += Math.PI * (most * (1 + rank / greatest) ** power) ** 2;
  return sum;
}

describe('how much light a ring stops', () => {
  const wholes = randomWholes(9120n);

  test('is what its members cover, one by one, shared out over its face', () => {
    let told = 0;
    for (let time = 0; time < 40; time += 1) {
      const count = wholes(2000, 100_000);
      const greatest = wholes(1, Math.ceil(count / 4));
      const least = wholes(1, 100) / 100;
      const [hole, wide] = [wholes(1100, 3000), wholes(10, 3000)];
      const swarm: SwarmOutside = {
        ...RUBBLE,
        count,
        greatest,
        each: { radius: { least, most: least * wholes(1, 30) } },
        spread: { disc: { radius: hole + wide, hole, thick: 1 } },
      };
      const [ring] = ringsOf(swarm);
      const face = Math.PI * ((hole + wide) ** 2 - hole ** 2);
      const thick = coveredBy(swarm) / face;
      if (thick < 1 / 5000) {
        expect(ring).toBeUndefined();
        continue;
      }
      told += 1;
      expect((ring?.thick ?? 0) / thick).toBeCloseTo(1, 4);
      expect([ring?.from, ring?.to]).toEqual([hole / 1000, (hole + wide) / 1000]);
      expect(ring).not.toHaveProperty('core');
    }
    expect(told).toBeGreaterThan(20);
  });

  test('is less and less toward the edge of one that thins out, and half of it lies where the recipe says', () => {
    for (const half of [2450, 2600, 2700]) {
      const [ring] = ringsOf({ spread: { disc: { radius: 4000, hole: 2000, half, thick: 1 } } });
      const { thick = 0, core = 0, from = 0, to = 0 } = ring ?? {};
      expect(core).toBeGreaterThan(0);
      /** What it covers between two distances, in square metres, in a great many narrow rings. */
      const covered = (inner: number, outer: number) => {
        const [steps, wide] = [4000, (outer - inner) / 4000];
        let sum = 0;
        for (let step = 0; step < steps; step += 1) {
          const out = inner + (step + 0.5) * wide;
          sum += 2 * Math.PI * out * wide * thick * fullnessOf(core, out / (1000 * to));
        }
        return sum;
      };
      const all = coveredBy(RUBBLE);
      expect(covered(1000 * from, 1000 * to) / all).toBeCloseTo(1, 4);
      expect(covered(1000 * from, half) / all).toBeCloseTo(1 / 2, 4);
      expect(fullnessOf(core, 1)).toBeCloseTo(0, 12);
    }
  });

  test('goes evenly from one date to the next, and is nothing before the first piece is there', () => {
    const on = (day: number): ExactDate => ({ day, nanoseconds: 0 });
    const there = [
      { share: 0 },
      { date: { date: on(100) }, share: 0 },
      { date: { date: on(300) }, share: 0.8 },
    ];
    const whole = ringsOf({})[0]?.thick ?? 0;
    const thickAt = (day: number) => {
      return (ringsOf({ there } as Partial<SwarmOutside>, on(day))[0]?.thick ?? 0) / whole;
    };
    expect([-500, 100, 150, 200, 300, 9000].map(thickAt).map((share) => Number(share.toFixed(9)))).toEqual([
      0, 0, 0.2, 0.4, 0.8, 0.8,
    ]);
    const life = { start: { date: on(0) }, end: { date: on(50) } };
    expect([-1, 0, 49, 50].map((day) => ringsOf({ life } as Partial<SwarmOutside>, on(day)).length)).toEqual([
      0, 1, 1, 0,
    ]);
  });
});

test('only a flat swarm that gives no light is a ring, and no ring is told that nobody could see', () => {
  expect(ringsOf({})).toHaveLength(1);
  const light = { watts: { least: 1, most: 2 }, kelvin: { least: 3000, most: 4000 } };
  expect(ringsOf({ each: { light } })).toEqual([]);
  expect(ringsOf({ each: { light, radius: { least: 1, most: 2 } } })).toEqual([]);
  expect(ringsOf({ spread: { ball: { radius: 4000 } } })).toEqual([]);
  expect(ringsOf({ spread: { web: { radius: 4000, voids: 100 } } })).toEqual([]);
  // Rocks far apart, as in a belt between two planets.
  expect(ringsOf({ count: 20, greatest: 1 })).toEqual([]);
  expect(ringsIn([hereWith([])], standAt(), DAY_0, [0.5, 0.5])).toEqual([]);
});

describe('the rings in a picture', () => {
  const inner: SwarmOutside = {
    ...RUBBLE,
    name: 'inner',
    spread: { disc: { radius: 1900, hole: 1200, thick: 1 } },
  };

  test('lie in the plane of the ball, are told in its radii, and come from the innermost out', () => {
    const [seen] = ringsIn([hereWith([RUBBLE, inner])], standAt(), DAY_0, [0.5, 0.5]);
    expect(seen).toMatchObject({ of: 'block:hand/ball', at: [0, 0, 0], strength: 1, shade: 1 });
    expect(seen?.radius).toBeCloseTo(1 / 9, 12);
    // The way up from them is up in this picture.
    expect(seen?.up).toEqual([0, 1, 0]);
    expect(seen?.rings.map(({ from, to }) => [from, to])).toEqual([
      [1.2, 1.9],
      [2, 4],
    ]);
  });

  test('are told where the ball itself lies outside of the picture, and not where they do as well', () => {
    const aside = (metres: number) => {
      return ringsIn([hereWith([RUBBLE], { at: [metres, 0, 0] })], standAt(), DAY_0, [0.5, 0.5]).length;
    };
    // The picture shows 4,500 m to each side of its middle, and the rings reach 4,000 m out.
    expect([0, 5600, 8000, 9300].map(aside)).toEqual([1, 1, 1, 0]);
  });

  test('are left out where they lie so far behind that nothing of them would show', () => {
    const behind = (metres: number) => {
      const [seen] = ringsIn([hereWith([RUBBLE], { at: [0, 0, -metres] })], standAt(), DAY_0, [0.5, 0.5]);
      return seen !== undefined;
    };
    // At its middle the picture is 9,000 m wide, and at the rings so many times as much. They are 4,000 m from end to middle.
    const wide = (metres: number) => 9000 + inFull() * metres;
    const last = (4000 * 720 - 9000) / inFull();
    expect(4000 / wide(last)).toBeCloseTo(1 / 720, 12);
    expect([0, 0.99 * last, 1.01 * last].map(behind)).toEqual([true, true, false]);
  });

  test('go clear with their ball and over a ground, and their shadow stays', () => {
    const at = (more: Partial<Here>, perspective = inFull()) => {
      const [seen] = ringsIn([hereWith([RUBBLE], more)], standAt(9000, perspective), DAY_0, [0.5, 0.5]);
      return [seen?.strength, seen?.shade];
    };
    expect(at({ shown: 0.25 })).toEqual([0.25, 1]);
    expect(at({ shown: 0 })).toEqual([0, 1]);
    expect(at({ out: 0.5 })).toEqual([0.5, 0.5]);
    expect(at({ out: 0 })).toEqual([undefined, undefined]);
    expect(at({}, inFull() / 2)).toEqual([0.5, 1]);
    expect(at({}, 0)).toEqual([0, 1]);
  });
});
