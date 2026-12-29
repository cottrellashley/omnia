import { describe, expect, test } from 'vitest';
import { CROWDS } from '../../../kit/looks/crowds.ts';
import {
  countsOf,
  GROWTHS,
  growthIn,
  longOf,
  outlinesOf,
  PICTURES,
  PLANTS,
  type Plant,
  picturesOf,
} from '../../../kit/looks/plants.ts';
import { CROWNS } from '../../../kit/shaders/pieces.ts';
import { crownOf, metInCrown } from '../../../kit/templates/crowd/crowns.ts';
import type { Corner } from '../../../kit/templates/crowd/shapes.ts';
import { type LeafOfSpray, leavesOf, stalksOf } from '../../../kit/templates/crowd/sprays.ts';
import { randomWholes } from '../../random.ts';

/* How plants grow: what must hold for every plant that there is, and for every one that is added. */

const random = randomWholes(3801n);
/** The picture of a crown reaches so far to every side of its middle. */
const REACHES = 1.15;
const plants: readonly Plant[] = PLANTS;
const sprays = Array.from({ length: PICTURES }, (_, picture) => picture).filter((picture) => {
  return growthIn(picture).lies !== 'in clumps';
});

/** To the right, up in the picture and toward the eye, which looks down at 45 degrees. */
function asSeen([right, ahead, up]: Corner): Corner {
  return [right, (ahead + up) * Math.SQRT1_2, (up - ahead) * Math.SQRT1_2];
}

const dot = (one: Corner, other: Corner) => one[0] * other[0] + one[1] * other[1] + one[2] * other[2];

test('each plant is a sort of crowd with the same name, and each sort that grows is a plant', () => {
  const grown = CROWDS.filter(({ measures }) => measures === 'its own').map(({ name }) => name);
  expect(grown.toSorted()).toEqual(plants.map(({ name }) => name).toSorted());
});

test('each plant has pictures of its crown and an outline for its leaves', () => {
  for (const plant of plants) {
    const { first, many } = picturesOf(plant.growth);
    expect(many).toBeGreaterThan(0);
    expect(first + many).toBeLessThanOrEqual(CROWNS.many);
    for (let picture = first; picture < first + many; picture += 1)
      expect(growthIn(picture).name).toBe(plant.growth);
    expect(outlinesOf(plant).length).toBeGreaterThan(0);
  }
});

test('all leaves and all stalks of a crown have room where they are kept', () => {
  for (const growth of GROWTHS.filter(({ lies }) => lies !== 'in clumps')) {
    const { stalks, leaves } = countsOf(growth);
    expect(stalks).toBeLessThanOrEqual(CROWNS.wood);
    expect(stalks * CROWNS.pieces + leaves).toBeLessThanOrEqual(CROWNS.strips);
  }
});

describe.each(sprays.map((picture) => [growthIn(picture).name, picture] as const))(
  'the crown of the %s in picture %i',
  (_, picture) => {
    const { tall } = growthIn(picture);
    const leaves = [...leavesOf(picture)];

    test('lies within its picture', () => {
      // The end of a limb is as wide as the limb, and round.
      const reachOf = (at: Corner, half: number) => {
        const [right, up] = asSeen(at);
        return Math.max(Math.abs(right) + half, (Math.abs(up) + half * Math.SQRT1_2) / longOf(tall));
      };
      const furthest = [
        ...leaves.map(({ place, points, half: [long] }) => {
          const tip: Corner = [0, 1, 2].map(
            (axis) => (place[axis] as number) + long * (points[axis] as number),
          ) as unknown as Corner;
          return reachOf(tip, 0);
        }),
        ...stalksOf(picture)
          .filter(({ wide: [wide] }) => wide > 0)
          .flatMap(({ starts, ends, wide }) => [reachOf(starts, wide[0]), reachOf(ends, wide[1])]),
      ];
      expect(Math.max(...furthest)).toBeLessThan(REACHES);
      // And it fills that, or it would be a small dab in a large square.
      expect(Math.max(...furthest)).toBeGreaterThan(0.8);
    });

    test('has leaves that point one way and look another way, at right angles, and has room for all of them', () => {
      expect(leaves.length).toBeLessThanOrEqual(CROWNS.shown);
      for (const { points, faces, half } of leaves) {
        expect(dot(points, points)).toBeCloseTo(1, 5);
        expect(dot(faces, faces)).toBeCloseTo(1, 5);
        expect(dot(points, faces)).toBeCloseTo(0, 5);
        expect(Math.min(...half)).toBeGreaterThan(0);
      }
    });

    test('is met at each leaf that looks at the eye, there or before it', () => {
      if (leaves.length === 0) return;
      const plant = plants.find(({ growth }) => growth === growthIn(picture).name) as Plant;
      const crown = { ...crownOf(0, plant), crown: picture };
      let [asked, met] = [0, 0];
      for (let round = 0; round < 60; round += 1) {
        const { place, faces } = leaves[random(0, leaves.length)] as LeafOfSpray;
        if (Math.abs(asSeen(faces)[2]) < 0.3) continue;
        const [right, up, toward] = asSeen(place);
        const found = metInCrown(crown, [right, up], longOf(tall));
        asked += 1;
        if (found && found.toward >= toward - 1e-6) met += 1;
      }
      expect(asked).toBeGreaterThan(5);
      // Some leaves have a gap in their middle, as a star has between its points.
      expect(met / asked).toBeGreaterThan(0.8);
    });
  },
);
