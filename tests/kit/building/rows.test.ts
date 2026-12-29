import { expect, test } from 'vitest';
import { ROOFINGS } from '../../../kit/looks/roofs.ts';
import {
  bytesOfColours,
  dressIn,
  dressOfAll,
  isMeadow,
  slopingIn,
} from '../../../kit/templates/building/dress.ts';
import { type Plan, planOf } from '../../../kit/templates/building/polygon.ts';
import { rowsOn, thicknessOf } from '../../../kit/templates/building/rows.ts';
import { chances } from '../../brain/views.ts';

/* The rows of houses on a solid that stands for a block, and what the colour of its roof tells of them. */

const lots = chances(61n);

/** A plan by its corners, turned by some angle round a place far from its middle, and the way that its first edge runs. */
function turned(corners: readonly (readonly [number, number])[], angle: number): [Plan, [number, number]] {
  const [ahead, aside] = [Math.cos(angle), Math.sin(angle)];
  const plan = planOf(corners.map(([x, y]) => [x * ahead - y * aside, x * aside + y * ahead] as const));
  return [plan as Plan, [ahead, aside]];
}
const box = (long: number, wide: number) =>
  [
    [-long / 2, 0],
    [long / 2, 0],
    [long / 2, wide],
    [-long / 2, wide],
  ] as const;

test('rows fill a block from edge to edge, as many as fit, whichever way it lies', () => {
  for (const [long, wide, many] of [
    [200, 60, 2],
    [90, 12, 1],
    [150, 100, 3],
    [120, 30, 1],
  ] as const) {
    const [plan, way] = turned(box(long, wide), lots.between(0, 2 * Math.PI));
    const rows = rowsOn(plan, way, 0);
    expect(rows.many).toBe(many);
    expect(rows.many * rows.deep).toBeCloseTo(wide, 0);
    expect(rows.middle).toBeCloseTo(wide / 2, 0);
  }
});

test('under sloping roofs the rows of a block lie closer, and on a very large block they are deeper', () => {
  const [town, way] = turned(box(200, 60), 1);
  expect(rowsOn(town, way, 1).many).toBe(3);
  const [large, along] = turned(box(500, 220), 2);
  expect(rowsOn(large, along, 0).deep).toBeGreaterThan(60);
});

test('a row that goes round a corner is as thick as a straight one, and so are the rows that are laid on it', () => {
  const corner = [
    [0, 0],
    [150, 0],
    [150, 12],
    [12, 12],
    [12, 90],
    [0, 90],
  ] as const;
  const [plan, way] = turned(corner, 0.4);
  expect(thicknessOf(plan)).toBeCloseTo(12, 0);
  expect(rowsOn(plan, way, 0).deep).toBeGreaterThan(9);
  expect(rowsOn(plan, way, 0).deep).toBeLessThan(15);
});

test('the colour of a block tells how many of its roofs slope, and whether grass grows there', () => {
  const dressed = (name: string) => {
    return bytesOfColours('#808080', ROOFINGS.find((roofing) => roofing.name === name)?.colour as string);
  };
  const sloping = ['tiles', 'shingles', 'thatch'].map(dressed);
  const told = (all: readonly Uint8Array[], counts: readonly number[]) => dressIn(dressOfAll(all, counts));
  for (let round = 0; round < 300; round += 1) {
    const counts = [lots.whole(0, 40), ...sloping.map(() => lots.whole(0, 1) * lots.whole(1, 20))];
    const whole = counts.reduce((sum, count) => sum + count, 0);
    if (whole === 0) continue;
    const share = 1 - (counts[0] as number) / whole;
    const dress = told([dressed('gravel'), ...sloping], counts);
    expect(Math.abs(slopingIn(dress) - share)).toBeLessThan(0.3);
    expect(isMeadow(dress)).toBe(false);
  }
  expect(slopingIn(dressIn(dressed('gravel')))).toBe(0);
  for (const one of sloping) expect(slopingIn(dressIn(one))).toBe(1);
  expect(isMeadow(told([dressed('grass'), dressed('shingles')], [7, 2]))).toBe(true);
  for (const name of ['plain', 'metal', 'glass']) expect(isMeadow(dressIn(dressed(name)))).toBe(false);
});
