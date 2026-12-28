import { describe, expect, test } from 'vitest';
import { TILT } from '../../contract/tilt.ts';
import { seenFrom } from '../../cook/ground/hidden.ts';
import { skyAt, skyOver } from '../../cook/ground/sky.ts';
import { outlasts, type Standing } from '../../cook/ground/standing.ts';
import { lengthOf } from '../../kit/templates/building/packed.ts';
import type { Corner, Face } from '../../kit/templates/building/solid.ts';
import type { Spot } from '../oracles/rays.ts';
import { countedSky } from '../oracles/sky.ts';
import { randomWholes } from '../random.ts';
import { blockOn, day, randomTown } from './built.ts';

const NORTH_UP = { heading: 0, tilt: TILT };
/** A house whose south-west corner stands there, so wide, so deep and so high. */
const house = (east: number, north: number, wide: number, deep: number, height: number) =>
  blockOn({
    at: [east, north, 0],
    outline: [
      [0, 0],
      [wide, 0],
      [wide, deep],
      [0, deep],
    ],
    height,
  });
/** The two bytes of one side of one house. The south wall is the first side, and the roof is the fifth. */
const skyOf = (town: readonly Standing[], of: number, side: number) => {
  const bytes = skyOver(town, seenFrom(NORTH_UP, town))[of] as Uint8Array;
  return [bytes[2 * side], bytes[2 * side + 1]] as [number, number];
};

describe('the sky that a side of a building sees', () => {
  test('is whole where nothing stands opposite', () => {
    expect(skyOf([house(0, 0, 10, 10, 8)], 0, 0)).toEqual([0, 0]);
    expect(skyAt([0, 0], 0)).toBe(1);
    expect(skyOf([house(0, 0, 10, 10, 8)], 0, 4)).toEqual([255, 0]);
  });

  test('in a long street, the two bytes say how high the other side is and how far off', () => {
    const [rise, gap] = skyOf([house(0, 0, 400, 10, 15), house(0, 22, 400, 10, 20)], 1, 0);
    expect(lengthOf(rise)).toBeGreaterThan(14);
    expect(lengthOf(rise)).toBeLessThan(16);
    expect(lengthOf(gap)).toBeGreaterThan(11);
    expect(lengthOf(gap)).toBeLessThan(13);
    // At the foot 15 m rise over a wall that is 12 m off, and over the other side the wall sees everything.
    expect(skyAt([rise, gap], 0)).toBeCloseTo(1 - 15 / Math.sqrt(15 * 15 + 12 * 12), 1);
    expect(skyAt([rise, gap], 17)).toBe(1);
  });

  test('over a roof beside a long high wall, it is what the slope up to the edge of that wall leaves', () => {
    const [sky] = skyOf([house(0, 0, 10, 10, 10), house(-300, 10, 600, 10, 30)], 0, 4);
    // The wall rises 20 m over the roof, 5 m from its middle.
    expect(sky / 255).toBeCloseTo((1 + 5 / Math.sqrt(20 * 20 + 5 * 5)) / 2, 1);
  });

  test('is not taken by a house that was there for only a part of the time', () => {
    const [front, back] = [house(0, 0, 40, 10, 10), house(0, 20, 40, 10, 20)];
    expect(skyOf([front, back], 1, 0)[0]).toBeGreaterThan(0);
    expect(skyOf([{ ...front, to: day(700) }, back], 1, 0)).toEqual([0, 0]);
  });

  test('is, in a random town, what counting the free directions gives', () => {
    const random = randomWholes(7n);
    const town = randomTown(random, 60);
    const seen = seenFrom({ heading: 20, tilt: TILT }, town);
    const sky = skyOver(town, seen);
    const off = { foot: [] as number[], middle: [] as number[], top: [] as number[], roof: [] as number[] };
    for (const [of, standing] of town.entries()) {
      if (of % 3 !== 0) continue;
      const faces = town.filter((other) => outlasts(other, standing)).flatMap(raised);
      for (const [at, face] of standing.faces.entries()) {
        const [first, second] = [sky[of]?.[2 * at] as number, sky[of]?.[2 * at + 1] as number];
        if (seen[of]?.[at] !== 1) continue;
        if (face.sort === 'deck') {
          const [x, y, z] = middleOf(standing, face);
          off.roof.push(first / 255 - countedSky(faces, [x, y, z + 0.001], [0, 0, 1], 12));
        }
        if (face.sort !== 'wall') continue;
        const top = Math.max(...face.corners.map(([, , up]) => up));
        for (const [name, height] of [
          ['foot', 1],
          ['middle', top / 2],
          ['top', top - 0.5],
        ] as const) {
          off[name].push(skyAt([first, second], height) - countedOn(standing, face, height, faces));
        }
      }
    }
    const [foot, middle, top, roof] = [off.foot, off.middle, off.top, off.roof].map(sizeOf) as [
      Size,
      Size,
      Size,
      Size,
    ];
    expect(off.foot.length).toBeGreaterThan(20);
    expect(off.roof.length).toBeGreaterThan(5);
    // The two numbers are fitted to the foot and to the middle. Further up a tower behind a low house is told less well.
    for (const { usual, worst } of [foot, middle, roof]) {
      expect(usual).toBeLessThan(0.04);
      expect(worst).toBeLessThan(0.15);
    }
    expect(top.usual).toBeLessThan(0.06);
    expect(top.worst).toBeLessThan(0.3);
  });
});

function raised({ at, faces }: Standing) {
  return faces.map(({ corners }) => ({
    corners: corners.map(([x, y, z]): Spot => [at[0] + x, at[1] + y, at[2] + z]),
  }));
}

function middleOf({ at }: Standing, { corners }: Face): Spot {
  const [x, y, z] = [0, 1, 2].map((axis) => {
    return (
      (at[axis] as number) +
      corners.reduce((sum, corner) => sum + (corner[axis] as number), 0) / corners.length
    );
  }) as [number, number, number];
  return [x, y, z];
}

/** What a wall sees at a height, counted at the places where the cook asks too: at one, or at three on a long wall. */
function countedOn(
  { at }: Standing,
  { corners }: Face,
  height: number,
  faces: readonly { corners: Spot[] }[],
) {
  const [from, to] = [corners[0], corners[1]] as readonly [Corner, Corner];
  const [east, north] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(east, north);
  const out: Spot = [north / long, 0 - east / long, 0];
  const shares = long > 10 ? [1 / 6, 1 / 2, 5 / 6] : [1 / 2];
  const counted = shares.map((share) => {
    const spot = [at[0] + from[0] + share * east, at[1] + from[1] + share * north] as const;
    return countedSky(faces, [spot[0] + 0.05 * out[0], spot[1] + 0.05 * out[1], at[2] + height], out, 12);
  });
  return counted.reduce((sum, sky) => sum + sky, 0) / shares.length;
}

interface Size {
  readonly usual: number;
  readonly worst: number;
}

function sizeOf(off: readonly number[]): Size {
  const sizes = off.map(Math.abs);
  return { usual: sizes.reduce((sum, size) => sum + size, 0) / sizes.length, worst: Math.max(...sizes) };
}
