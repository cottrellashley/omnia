import { describe, expect, test } from 'vitest';
import type { ExactDate } from '../../contract/time/dates.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { lightOfDay, yearAt } from '../../engine/brain/year.ts';
import type { YearSeen } from '../../engine/plan/plan.ts';
import { cooked } from '../cook/cooked.ts';
import { laidIn } from '../cook/laid.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';
import { WINDOW } from './views.ts';

/*
 * What the year does to trees and grass. It follows from the light of a day alone, so it is held against places whose trees
 * everybody knows, and against what has to be true of any year on any ball.
 */

/** How far a ball like ours leans, and how many days its year has. */
const [LEAN, YEAR] = [Math.sin((23.44 * Math.PI) / 180), 365.24];
/** Of the first of each month, how many days lie before it in a year. */
const MONTHS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;

/** The sine of how high the lamp stands over the equator after such a share of a year from the day on which it stands over it. */
function heightOfLamp(share: number, lean = LEAN): number {
  return lean * Math.sin(2 * Math.PI * share);
}

/** The year of a place after such a share of it. */
function yearAfter(share: number, north: number, lean = LEAN, evened = 0): YearSeen {
  const season = [heightOfLamp(share, lean), heightOfLamp(share - 0.25, lean)] as const;
  return yearAt(north, { season, evened });
}

/** The same on a day of a month, for a place so many degrees to the north. */
function on(day: number, month: number, degrees: number): YearSeen {
  const share = ((MONTHS[month - 1] as number) + day - 1 - 79) / YEAR;
  return yearAfter(share, Math.sin((degrees * Math.PI) / 180));
}

describe('the year of a town as far north as New York', () => {
  const NORTH = 40.7;

  test('has bare trees and withered grass in winter', () => {
    for (const [day, month] of [
      [1, 12],
      [1, 1],
      [15, 2],
      [1, 4],
    ] as const) {
      const { leaves, withered } = on(day, month, NORTH);
      expect(leaves).toBeLessThan(0.03);
      expect(withered).toBeGreaterThan(0.5);
    }
  });

  test('has its first leaves in April and all of them by June, and they are young at first', () => {
    expect(on(20, 4, NORTH).leaves).toBeGreaterThan(0.05);
    expect(on(20, 4, NORTH).leaves).toBeLessThan(0.5);
    for (const month of [6, 7, 8, 9]) expect(on(1, month, NORTH)).toMatchObject({ leaves: 1, turned: 0 });
    expect(on(10, 5, NORTH).young).toBeGreaterThan(0.5);
    expect(on(1, 7, NORTH)).toEqual({ leaves: 1, turned: 0, young: 0, withered: 0 });
  });

  test('has coloured leaves in October, and loses them in November', () => {
    const [early, late] = [on(1, 10, NORTH), on(30, 10, NORTH)];
    expect(early.turned).toBeLessThan(0.1);
    expect(late.turned).toBeGreaterThan(0.6);
    expect(late.leaves).toBeGreaterThan(0.8);
    expect(on(12, 11, NORTH).leaves).toBeGreaterThan(0.3);
    expect(on(12, 11, NORTH).leaves).toBeLessThan(0.8);
  });
});

test('trees near the equator keep their leaves all year', () => {
  for (const degrees of [0, 1.3, -13.5]) {
    for (let month = 1; month <= 12; month += 1) {
      expect(on(1, month, degrees)).toMatchObject({ leaves: 1, turned: 0, young: 0 });
    }
  }
});

test('the further from the equator, the later leaves come and the sooner they fall', () => {
  const inLeaf = (degrees: number) => {
    const days = Array.from({ length: 365 }, (_, day) => day);
    const green = days.filter(
      (day) => yearAfter(day / 365, Math.sin((degrees * Math.PI) / 180)).leaves > 0.5,
    );
    return green.length;
  };
  const many = [30, 40, 50, 60, 66].map(inLeaf);
  expect(many[0]).toBeGreaterThan(230);
  expect(many).toEqual(many.toSorted((one, other) => other - one));
  expect(many.at(-1)).toBeGreaterThan(60);
  expect(many.at(-1)).toBeLessThan(150);
});

describe('on any ball, however far it leans', () => {
  const LEANS = [0, 5, 23.44, 40, 75].map((degrees) => Math.sin((degrees * Math.PI) / 180));
  const NORTHS = [-0.98, -0.6, -0.2, 0, 0.35, 0.66, 0.9, 1];

  test('nothing jumps from day to day, or from one year to the next', () => {
    const STEPS = 4000;
    for (const lean of LEANS) {
      for (const north of NORTHS) {
        let last = yearAfter(-1 / STEPS, north, lean);
        for (let step = 0; step <= STEPS; step += 1) {
          const next = yearAfter(step / STEPS, north, lean);
          for (const name of ['leaves', 'turned', 'young', 'withered'] as const) {
            expect(next[name]).toBeGreaterThanOrEqual(0);
            expect(next[name]).toBeLessThanOrEqual(1);
            // The colour of a leaf counts only where there is one.
            const counts = name === 'turned' || name === 'young' ? Math.min(last.leaves, next.leaves) : 1;
            expect(
              counts * Math.abs(next[name] - last[name]),
              `${name} ${lean} ${north} ${step}`,
            ).toBeLessThan(0.05);
          }
          last = next;
        }
      }
    }
  });

  test('the other half of it has the same half a year later', () => {
    for (const lean of LEANS) {
      for (const north of NORTHS) {
        for (const share of [0, 0.07, 0.31, 0.44, 0.62, 0.9]) {
          const [here, there] = [yearAfter(share, north, lean), yearAfter(share + 0.5, -north, lean)];
          for (const name of ['leaves', 'turned', 'young', 'withered'] as const) {
            expect(there[name]).toBeCloseTo(here[name], 6);
          }
        }
      }
    }
  });

  test('without a lean there are no seasons, and where years rush by there are none either', () => {
    for (const north of NORTHS) {
      for (const share of [0, 0.2, 0.5, 0.8]) {
        expect(yearAfter(share, north, 0)).toEqual({ leaves: 1, turned: 0, young: 0, withered: 0 });
        const rushing = yearAfter(share, north, LEAN, 1);
        expect(rushing).toMatchObject({ leaves: 1, turned: 0, young: 0 });
        expect(rushing.withered).toBeCloseTo(yearAfter(0, north, LEAN, 1).withered, 9);
      }
    }
  });
});

test('the light of a day is what falls on the ground while the lamp is up', () => {
  /** Adds up one turn step by step. On the equator, with the lamp right over it, that is 1. */
  const slowly = (north: number, lamp: number) => {
    const steps = 20_000;
    const across = Math.sqrt((1 - north ** 2) * (1 - lamp ** 2));
    let sum = 0;
    for (let step = 0; step < steps; step += 1) {
      const turn = (2 * Math.PI * (step + 0.5)) / steps;
      sum += Math.max(0, north * lamp + across * Math.cos(turn));
    }
    return (sum * Math.PI) / steps;
  };
  expect(lightOfDay(0, 0)).toBeCloseTo(1, 12);
  for (const north of [-1, -0.9, -0.4, 0, 0.3, 0.65, 0.93, 1]) {
    for (const lamp of [-0.6, -0.39, 0, 0.2, 0.39, 0.9]) {
      expect(lightOfDay(north, lamp)).toBeCloseTo(slowly(north, lamp), 5);
    }
  }
});

test('a plan says of the trees of a town what the year does there on its date', async () => {
  const whole = await cooked(tinyWorld('one'));
  const known = await knownFrom(whole);
  const [laid] = laidIn(whole.block);
  const { parent, place } = laid?.block.thing(laid.ground.of) ?? {};
  if (!laid || !parent) throw new Error('This world has no town.');
  const plate = place && 'ground' in place ? place.plate : undefined;
  const { firstView } = whole.world.release;
  const at = (date: ExactDate) => {
    const ground = inDegrees(carried(whole.world, parent, side(laid.middle), plate, date));
    const angles = { ...firstView.angles, ground };
    return planOf(known, { ...firstView, angles, width: 300, date }, WINDOW).stays.map(({ year }) => year);
  };
  const days = Array.from({ length: 12 }, (_, month) => at({ day: 9000 + 30 * month, nanoseconds: 0 }));
  const leaves = days.flatMap((stays) => stays.map((year) => year?.leaves));
  expect(leaves.length).toBeGreaterThanOrEqual(12);
  expect(Math.min(...(leaves as number[]))).toBeLessThan(0.1);
  expect(Math.max(...(leaves as number[]))).toBe(1);
});
