import { expect, test } from 'vitest';
import { NO_MODEL, STAY_BYTES } from '../../contract/lives.ts';
import type { Offset } from '../../contract/plane.ts';
import { madeOfBridge } from '../../kit/templates/bridge/faces.ts';
import { bridgeAt, bytesOfBridge } from '../../kit/templates/bridge/packed.ts';
import { bytesOf, solidAt } from '../../kit/templates/building/packed.ts';
import { mostStandingOn } from '../../kit/templates/building/standing.ts';
import { bytesOfCover, coverAt, rounded } from '../../kit/templates/cover/packed.ts';
import { NOWHERE, reachesIn } from '../../kit/templates/reaches.ts';
import { randomWholes } from '../random.ts';
import { someBridge } from './bridge/some.ts';
import { randomSight, randomSolids } from './building/forms.ts';

/* Where the shapes of a page begin, and how far each goes. */

const random = randomWholes(83n);

const houses = randomSolids(84n, 150).map((solid, at) => bytesOf(solid, randomSight(BigInt(at), solid)));
const covers = Array.from({ length: 150 }, () => {
  const line = Array.from({ length: random(3, 30) }, (): Offset => {
    return [random(-4000, 4000) / 40, random(-4000, 4000) / 40];
  });
  return bytesOfCover(rounded(random(0, 2) ? { line, width: random(1, 40) } : { line }, 1), 1);
});

const bridges = Array.from({ length: 60 }, () => bytesOfBridge(someBridge(random)));

/**
 * The rows of a page in any order: houses, pieces of the cover, stretches of bridges, and copies of a model, which have no
 * shape of their own.
 */
const rows = [...houses, ...covers, ...bridges, ...Array.from({ length: 60 }, () => undefined)]
  .map((shape) => ({ shape, place: random(0, 2 ** 24) }))
  .sort((one, other) => one.place - other.place)
  .map(({ shape }) => shape);

const table = new Uint8Array(rows.length * STAY_BYTES);
for (const [row, shape] of rows.entries()) table[row * STAY_BYTES + 7] = shape ? NO_MODEL : 3;
const shapes = new Uint8Array(rows.flatMap((shape) => [...(shape ?? [])]));

const { begins, far, high } = reachesIn({ table, shapes });

test('each shape is found where it begins, and a copy of a model has none', () => {
  let at = 0;
  for (const [row, shape] of rows.entries()) {
    expect(begins[row]).toBe(shape ? at : NOWHERE);
    at += shape?.length ?? 0;
  }
});

test('nothing of a house lies further from its place, or higher, than it is said to reach, and something lies so far', () => {
  for (const [row, shape] of rows.entries()) {
    if (!shape || !houses.includes(shape)) continue;
    const { plan, height, roof } = solidAt(shapes, begins[row] as number).solid;
    const corners = [plan.outline, ...plan.yards].flat().map(([x, y]) => Math.hypot(x, y));
    const top = height + roof.height + mostStandingOn(roof);
    expect(Math.max(...corners)).toBeLessThanOrEqual(far[row] as number);
    expect(top).toBeLessThanOrEqual(high[row] as number);
    expect((far[row] as number) / Math.max(...corners)).toBeLessThan(1.0001);
    expect((high[row] as number) / top).toBeLessThan(1.0001);
  }
});

test('nothing of a bridge is met further from its place, or higher, than it is said to reach', () => {
  for (const [row, shape] of rows.entries()) {
    if (!shape || !bridges.includes(shape)) continue;
    const { faces } = madeOfBridge(bridgeAt(shapes, begins[row] as number));
    const corners = faces.flatMap(({ corners }) => corners);
    // A line of sight leans by 45 degrees. So it is further off at the height of the place than where it meets a foot.
    const furthest = Math.max(...corners.map(([x, y, up]) => Math.hypot(x, y) + Math.max(0, 0 - up)));
    expect(furthest).toBeLessThanOrEqual(far[row] as number);
    expect(Math.max(...corners.map(([, , up]) => up))).toBeLessThanOrEqual(high[row] as number);
  }
});

test('a piece of the cover reaches as far as its line and half its width, and nowhere up', () => {
  for (const [row, shape] of rows.entries()) {
    if (!shape || !covers.includes(shape)) continue;
    const { line, width = 0 } = coverAt(shapes, begins[row] as number);
    const furthest = Math.max(...line.map(([x, y]) => Math.hypot(x, y))) + width / 2;
    expect((far[row] as number) / furthest).toBeCloseTo(1, 4);
    expect(far[row] as number).toBeGreaterThanOrEqual(furthest);
    expect(high[row]).toBe(0);
  }
});
