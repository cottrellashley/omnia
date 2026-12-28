import { describe, expect, test } from 'vitest';
import { ROOFS } from '../../contract/buildings.ts';
import { type Heights, heightAt } from '../../contract/ground.ts';
import type { Offset } from '../../contract/plane.ts';
import { TILT } from '../../contract/tilt.ts';
import { boxOf, plotsUnder } from '../../cook/ground/plots.ts';
import { heightIn, pieceUnder } from '../../cook/ground/relief.ts';
import {
  fallOf,
  INTO_THE_GROUND,
  placeOf,
  type Reach,
  sightOf,
  standingOf,
} from '../../cook/ground/standing.ts';
import { facesOf } from '../../kit/templates/building/faces.ts';
import { middleOf, type Placed, type Shaped, solidOf } from '../../kit/templates/building/from-recipe.ts';
import type { Corner } from '../../kit/templates/building/solid.ts';
import { randomWholes } from '../random.ts';
import { ALWAYS } from './built.ts';

const random = randomWholes(23n);
const between = (low: number, high: number) => low + ((high - low) * random(0, 100_000)) / 100_000;

/** Heights that go up and down, with some of them under the ball. No wall goes further into the ground than any may. */
const HILLS: Heights = {
  apart: 12.5,
  rows: Array.from({ length: 61 }, () => Array.from({ length: 81 }, () => between(-4, 4))),
};

/** An outline of four to seven corners, that go round one place. */
function outline(): Offset[] {
  const [east, north, count] = [between(-450, 450), between(-330, 330), random(4, 8)];
  return Array.from({ length: count }, (_, at): Offset => {
    const [way, far] = [((at + between(0, 0.8)) / count) * 2 * Math.PI, between(3, 30)];
    return [east + far * Math.cos(way), north + far * Math.sin(way)];
  });
}

describe('the plot under a building', () => {
  test.each(ROOFS)('holds all of it, with a roof that is %s', (shape) => {
    for (let round = 0; round < 300; round += 1) {
      const facing = { heading: random(0, 359), tilt: TILT };
      const isSteep = shape !== 'flat' && shape !== 'dome';
      const units = { rim: 1, lifts: between(0, 1), plant: between(0, 1), tanks: random(0, 2) };
      const roof = { shape, ...(isSteep && { pitch: between(5, 75) }), ...(shape === 'flat' && units) };
      const begins = random(0, 4) === 0 ? between(1, 20) : 0;
      const building: Shaped = {
        outline: outline(),
        height: begins + between(1, 60),
        ...(begins > 0 && { from: begins }),
        ...(shape !== 'flat' && random(0, 2) === 0 && { roofHeight: between(0.5, 20) }),
      };
      const groundAt = (at: Offset) => heightAt(HILLS, at);
      const { solid, place, ground } = solidOf(building, { roof }, groundAt) as Placed;
      const at = middleOf(building.outline);
      expect(place).toEqual(at);
      const plot = plotsUnder(facing)(building, roof, at, groundAt(at));
      const made = standingOf(solid, facesOf(solid), [...place, ground], ALWAYS);
      expect(isIn(placeOf(made), plot.onGround)).toBe(true);
      const sight = sightOf(facing);
      const foot = begins > 0 ? solid.from : 0 - INTO_THE_GROUND;
      const under = solid.plan.outline.map(([e, n]): Corner => [e, n, foot]);
      for (const [e, n, up] of [...under, ...made.faces.flatMap(({ corners }) => corners)]) {
        const [right, ahead] = fallOf(sight, [place[0] + e, place[1] + n, ground + up]);
        expect(isIn([right, right, ahead, ahead], plot.onSheet)).toBe(true);
      }
    }
  });
});

test('a piece of the heights gives the same as the whole, to the last bit, also past the edge', () => {
  for (let round = 0; round < 500; round += 1) {
    const [east, north] = [between(-700, 700), between(-600, 600)];
    const box: Reach = [east, east + between(0, 200), north, north + between(0, 200)];
    const at: Offset = [between(box[0], box[1]), between(box[2], box[3])];
    const piece = JSON.parse(JSON.stringify(pieceUnder(HILLS, box)));
    expect(heightIn(piece)(at)).toBe(heightAt(HILLS, at));
  }
  expect(heightIn(undefined)([5, 5])).toBe(0);
});

test('the box round an outline reaches as far as its corners do', () => {
  const box = boxOf([
    [3, -4],
    [9, 2],
    [-1, 7],
  ]);
  expect(box).toEqual([-1, 9, -4, 7]);
});

function isIn(inner: Reach, outer: Reach): boolean {
  return (
    outer[0] <= inner[0] &&
    outer[1] >= inner[1] &&
    (outer[2] as number) <= (inner[2] as number) &&
    (outer[3] as number) >= (inner[3] as number)
  );
}
