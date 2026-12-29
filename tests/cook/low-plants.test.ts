import { beforeAll, describe, expect, test } from 'vitest';
import type { Offset } from '../../contract/plane.ts';
import { someOfCrowdAt } from '../../kit/templates/crowd/packed.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { coarser, cooked } from './cooked.ts';
import { laidIn } from './laid.ts';
import { type RowOnPage, rowsOnPages } from './on-pages.ts';

/*
 * Plants that are lower than 2 m, such as grass and moss. There are far more of them than trees, they stand far closer
 * together, and one of a few centimetres has to come out as large as it is.
 */

const random = randomWholes(3802n);
/** They are told in steps of so many metres. */
const STEP = 1 / 64;

describe('low plants on their pages', { timeout: 60_000 }, () => {
  const world = coarser(tinyWorld('one'), 16);
  /** Tufts of grass on a piece of 60 by 60 metres, cushions of moss on a much smaller one, and one tree among them. */
  const stand = [
    ...Array.from({ length: 900 }, () => {
      return [
        random(-300, 301) / 10,
        random(-300, 301) / 10,
        random(20, 120) / 100,
        random(30, 140) / 100,
      ] as const;
    }),
    ...Array.from({ length: 200 }, () => {
      return [
        random(-300, 301) / 100,
        random(-300, 301) / 100,
        random(3, 9) / 100,
        random(8, 40) / 100,
      ] as const;
    }),
    [2, 3, 9, 6] as const,
  ];
  let rows: RowOnPage[];

  beforeAll(async () => {
    const parts = world.parts.map((part) => {
      if (part.kind !== 'ground') return part;
      return {
        ...part,
        buildings: [],
        bridges: [],
        crowds: [{ name: 'grass', look: 'tussock', groups: [{ stand }] }],
      };
    });
    const whole = await cooked({ ...world, parts });
    const [laid] = laidIn(whole.block);
    if (!laid) throw new Error('This world has no ground.');
    rows = (await rowsOnPages(whole, laid.middle, laid.radius)).filter(({ isCrowd }) => isCrowd);
  });

  test('come back where they stand, and as large as they are', () => {
    const found = rows.flatMap((row) => {
      const some = someOfCrowdAt(row.shape.bytes, row.shape.begins);
      if ('files' in some) throw new Error('No plant goes along a line.');
      const [east, north] = row.ahead;
      return some.map(({ at: [right, ahead], high, wide }) => {
        const at: Offset = [
          row.at[0] + right * north + ahead * east,
          row.at[1] - right * east + ahead * north,
        ];
        return { at, high, wide };
      });
    });
    expect(found).toHaveLength(stand.length);
    const left = new Set(found);
    for (const [east, north, high, wide] of stand.filter(([, , high]) => high < 2)) {
      const same = [...left].find((one) => {
        const isAsLarge = Math.abs(one.high - high) <= STEP / 2 && Math.abs(one.wide - wide) <= STEP / 2;
        return isAsLarge && Math.hypot(one.at[0] - east, one.at[1] - north) < 1.5 * STEP;
      });
      if (!same) throw new Error(`No page has the plant at ${east}, ${north}.`);
      left.delete(same);
    }
  });

  test('lie together in small squares, so that none is called for before it can be seen', () => {
    for (const { shape } of rows) {
      const some = someOfCrowdAt(shape.bytes, shape.begins);
      if ('files' in some) continue;
      const isLow = some.some(({ high }) => high < 2);
      // The tree lies apart from them.
      if (isLow) for (const { high } of some) expect(high).toBeLessThan(2);
      const reach = Math.max(...some.map(({ at }) => Math.hypot(...at)));
      if (isLow) expect(reach).toBeLessThan(32 * Math.SQRT2);
    }
  });
});
