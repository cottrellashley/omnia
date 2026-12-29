import { describe, expect, test } from 'vitest';
import { turned as turnedAbout } from '../../contract/axes.ts';
import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { compassAt, pairOf, wayTo } from '../../contract/plane.ts';
import type { Direction } from '../../contract/tiles.ts';
import { axesOnGround, axesOver, TILT } from '../../contract/tilt.ts';
import { isDuring } from '../../contract/time/dates.ts';
import { seenFrom } from '../../cook/ground/hidden.ts';
import { sidesOf } from '../../cook/ground/sides.ts';
import type { Standing } from '../../cook/ground/standing.ts';
import { firstMet, type Spot } from '../oracles/rays.ts';
import { randomWholes } from '../random.ts';
import { blockOn, day, gableOn, randomTown } from './built.ts';

const NORTH_UP = { heading: 0, tilt: TILT };
/** Square corners, 10 m by 10 m, so many metres to the east and to the north. */
const square = (east: number, north: number, height: number) =>
  blockOn({
    at: [east, north, 0],
    outline: [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
    height,
  });

describe('a few houses, looked at from the south', () => {
  test('of a house that stands alone, the south wall and the roof show, and no other side', () => {
    // The walls stand on the south, east, north and west edges, in this order, and then comes the roof.
    expect(seenFrom(NORTH_UP, [square(0, 0, 8)])).toEqual([Uint8Array.of(1, 0, 0, 0, 1)]);
  });

  test('a heading between two ways shows two walls', () => {
    expect(seenFrom({ heading: 45, tilt: TILT }, [square(0, 0, 8)])).toEqual([Uint8Array.of(1, 0, 0, 1, 1)]);
  });

  test('a wall is hidden where the house in front of it is as high as it is far off, and more', () => {
    const [, behind] = seenFrom(NORTH_UP, [square(0, 0, 13), square(0, 15, 8)]) as [Uint8Array, Uint8Array];
    // The house in front ends 5 m before the wall, and its top hides what lies lower than 13 - 5 = 8 m there.
    expect(behind).toEqual(Uint8Array.of(0, 0, 0, 0, 1));
    const [, freed] = seenFrom(NORTH_UP, [square(0, 0, 12.9), square(0, 15, 8)]) as [Uint8Array, Uint8Array];
    expect(freed).toEqual(Uint8Array.of(1, 0, 0, 0, 1));
  });

  test('a wall between two houses of one height is hidden, and so is a low house behind a high one', () => {
    expect(seenFrom(NORTH_UP, [square(0, 0, 8), square(0, 10, 8)])[1]).toEqual(Uint8Array.of(0, 0, 0, 0, 1));
    expect(seenFrom(NORTH_UP, [square(0, 0, 40), square(0, 10, 8)])[1]).toEqual(Uint8Array.of(0, 0, 0, 0, 0));
  });

  test('a tower going up never costs the house behind it a wall or its roof', () => {
    const tower = square(0, 0, 40);
    const house = square(0, 12, 10);
    expect(seenFrom(NORTH_UP, [tower, house])[1]).toEqual(Uint8Array.of(0, 0, 0, 0, 0));
    for (const changesHeight of [false, true]) {
      const front = { ...tower, changesHeight: true };
      const back = { ...house, changesHeight };
      expect(seenFrom(NORTH_UP, [front, back])[1]).toEqual(Uint8Array.of(1, 0, 0, 0, 1));
      const [kept] = sidesOf(NORTH_UP, [front, back], [1]);
      expect(kept?.walls[0]?.look).toBe('seen');
      expect(kept?.walls[0]?.rise).toBeGreaterThan(0);
      expect(kept?.roof).toBeDefined();
    }
  });

  test('two houses hide together what neither hides alone', () => {
    const wall = blockOn({
      at: [0, 10, 0],
      outline: [
        [0, 0],
        [20, 0],
        [20, 5],
        [0, 5],
      ],
      height: 6,
    });
    expect(seenFrom(NORTH_UP, [square(0, 0, 9), wall])[1]?.[0]).toBe(1);
    expect(seenFrom(NORTH_UP, [square(0, 0, 9), square(10, 0, 9), wall])[2]?.[0]).toBe(0);
  });

  test('a neighbour that was not there all the time brings the wall behind it back', () => {
    const [front, behind] = [square(0, 0, 40), square(0, 10, 8)];
    const pulledDown: Standing = { ...front, to: day(700) };
    expect(seenFrom(NORTH_UP, [pulledDown, behind])[1]).toEqual(Uint8Array.of(1, 0, 0, 0, 1));
    // Behind it stood a house only while it was there itself, so that one was never seen.
    const before: Standing = { ...behind, from: day(100), to: day(700) };
    expect(seenFrom(NORTH_UP, [pulledDown, before])[1]).toEqual(Uint8Array.of(0, 0, 0, 0, 0));
  });

  test('a roof that slopes hides up to its top', () => {
    const outline = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ] as const;
    const gable = gableOn({ outline, height: 4 }, 6);
    const [low, high] = [2.9, 5.1].map((height) => blockOn({ at: [0, 12, 0], outline, height }));
    // The line of the top lies 10 m high and 5 m in, so it hides 10 - 7 = 3 m of a wall that is 2 m behind the house.
    expect(seenFrom(NORTH_UP, [gable, low as Standing])[1]?.[0]).toBe(0);
    expect(seenFrom(NORTH_UP, [gable, high as Standing])[1]?.[0]).toBe(1);
  });
});

/** Every face of a town where it stands, with what was found of it. */
function facesIn(town: readonly Standing[], seen: readonly Uint8Array[]) {
  return town.flatMap(({ at, faces, from, to }, of) => {
    return faces.map(({ corners }, face) => ({
      of,
      face,
      from,
      to,
      isSeen: seen[of]?.[face] === 1,
      corners: corners.map(([x, y, z]): Spot => [at[0] + x, at[1] + y, at[2] + z]),
    }));
  });
}

describe.each([
  { heading: 0, seed: 1n },
  { heading: 20, seed: 2n },
  { heading: 137.5, seed: 3n },
])('towns of 60 houses with the heading $heading', ({ heading, seed }) => {
  const random = randomWholes(seed);
  const facing = { heading, tilt: TILT };
  const towns = Array.from({ length: 4 }, () => randomTown(random, 60));
  const toward = axesOnGround(facing).toward;
  const down: Spot = [0 - toward[0], 0 - toward[1], 0 - toward[2]];

  test('10,000 lines from the eye meet the same place with all sides and with those that are left', () => {
    let [met, other] = [0, 0];
    for (const town of towns) {
      const faces = facesIn(town, seenFrom(facing, town));
      for (let ray = 0; ray < 2500; ray += 1) {
        const date = day(random(0, 1000));
        const there = faces.filter((face) => isDuring(date, face));
        const { at } = town[random(0, town.length)] as Standing;
        // A line that runs through a corner to the last bit may slip in between two faces, so none aims at a round number.
        const [aside, along] = [random(-3000, 18000) / 1000 + 0.0003, random(-3000, 18000) / 1000 + 0.0004];
        const place = [at[0] + aside, at[1] + along, at[2] + 2] as const;
        const eye: Spot = [
          place[0] + 300 * toward[0],
          place[1] + 300 * toward[1],
          place[2] + 300 * toward[2],
        ];
        const all = firstMet(there, eye, down);
        const left = firstMet(
          there.filter(({ isSeen }) => isSeen),
          eye,
          down,
        );
        if (all) met += 1;
        if (Math.abs((all?.far ?? 0) - (left?.far ?? 0)) > 0.02) other += 1;
      }
    }
    expect(met).toBeGreaterThan(6000);
    expect(other).toBe(0);
  });

  test('a lamp meets many sides that the eye never sees, so all of them stay for the shadows', () => {
    const [town] = towns as [Standing[], ...Standing[][]];
    const before = structuredClone(town);
    const faces = facesIn(town, seenFrom(facing, town));
    expect(town).toEqual(before);
    // The lamp stands behind the town as the eye has it, so it shines on what is turned away.
    const shines: Spot = [toward[0], toward[1], 0 - toward[2]];
    let [lit, neverSeen] = [0, 0];
    for (let ray = 0; ray < 500; ray += 1) {
      const { at } = town[random(0, town.length)] as Standing;
      const place = [
        at[0] + random(0, 12000) / 1000 + 0.0003,
        at[1] + random(0, 12000) / 1000 + 0.0004,
        at[2] + 2,
      ];
      const lamp = place.map((far, axis) => far - 300 * (shines[axis] as number)) as unknown as Spot;
      const met = firstMet(faces, lamp, shines);
      if (!met) continue;
      lit += 1;
      if (!met.face.isSeen) neverSeen += 1;
    }
    expect(lit).toBeGreaterThan(300);
    expect(neverSeen / lit).toBeGreaterThan(0.1);
  });

  test('hardly any side is kept that no line from the eye ever meets', () => {
    let [kept, idle] = [0, 0];
    for (const town of towns.slice(0, 2)) {
      const faces = facesIn(town, seenFrom(facing, town));
      const days = new Set(town.map(({ from }) => from.day));
      const all = [...days].map((date) => faces.filter((face) => isDuring(day(date), face)));
      for (const face of faces.filter(({ isSeen }) => isSeen)) {
        kept += 1;
        const there = all.filter((there) => there.includes(face));
        // A coarse net first, because most faces show almost anywhere.
        const isMet = [3, 24].some((across) => {
          const spots = spotsOn(face.corners, across);
          return there.some((there) => spots.some((spot) => !firstMet(there, spot, toward, 1e-4)));
        });
        if (!isMet) idle += 1;
      }
    }
    expect(kept).toBeGreaterThan(250);
    expect(idle / kept).toBeLessThan(0.03);
  });
});

/** Places spread evenly over a face with three corners or four. */
function spotsOn(corners: readonly Spot[], across: number): Spot[] {
  const [a, b, c, d = c] = corners as [Spot, Spot, Spot, Spot?];
  return Array.from({ length: across * across }, (_, at): Spot => {
    const [u, v] = [((at % across) + 0.5) / across, (Math.floor(at / across) + 0.5) / across];
    const axis = (i: 0 | 1 | 2) => (1 - v) * ((1 - u) * a[i] + u * b[i]) + v * ((1 - u) * d[i] + u * c[i]);
    return [axis(0), axis(1), axis(2)];
  });
}

/*
 * The cook works a piece of ground as a flat sheet with one heading. The engine draws the same walls on the ball, where
 * north is another way at every place, and where a plate has carried them round. Both have to mean the same side.
 */
describe.each<{ readonly called: string; readonly middle: Pair; readonly turned: number }>([
  { called: 'near a pole', middle: [70, 89.9901], turned: 0 },
  { called: 'on a pole', middle: [-30, -90], turned: 0 },
  { called: 'on a plate that has turned', middle: [12, 41], turned: 28 },
  { called: 'near a pole, on a plate that has turned', middle: [-100, -89.99], turned: -73 },
])('a wall is left out only if the picture on the ball shows its back, $called', ({ middle, turned }) => {
  const radius = 6.371e6;
  const pole = directionOf([-50, 20]);
  const carried = (way: Direction) => turnedAbout(way, pole, turned);
  const random = randomWholes(7n);
  const walls = Array.from({ length: 300 }, () => {
    const facing = { heading: random(0, 360), tilt: TILT };
    const [way, turn] = [random(0, 360), random(0, 90)].map((degrees) => (degrees * Math.PI) / 180);
    const far = random(0, 3000);
    const at: Spot = [far * Math.sin(way as number), far * Math.cos(way as number), 0];
    const [e, n] = [8 * Math.cos(turn as number), 8 * Math.sin(turn as number)];
    const house = blockOn({
      at,
      outline: [
        [0, 0],
        [e, n],
        [e - n, n + e],
        [-n, e],
      ],
      height: 6,
    });
    const [seen] = seenFrom(facing, [house]) as [Uint8Array];
    return house.faces.slice(0, 4).map(({ corners }, wall) => {
      const onBall = corners.map(([x, y, z]) => {
        const way = carried(wayTo(compassAt(middle), [at[0] + x, at[1] + y], radius));
        return way.map((share) => share * (radius + z)) as unknown as Spot;
      });
      return {
        facing,
        place: onBall[0] as Spot,
        out: outOf(onBall as [Spot, Spot, Spot]),
        isSeen: seen[wall] === 1,
      };
    });
  }).flat();
  /** How many walls would be left out in a picture that shows their front, or kept in one that shows their back. */
  const wrongFrom = (towardOf: (wall: (typeof walls)[number]) => Direction) => {
    return walls.filter((wall) => {
      const shows = dot(wall.out, towardOf(wall));
      // Nobody sees a wall from its very end, and over a piece this wide the ball bends by a thousandth.
      return Math.abs(shows) > 0.002 && shows > 0 !== wall.isSeen;
    }).length;
  };

  test('as long as the picture keeps to the north of the middle of the piece', () => {
    expect(wrongFrom(({ facing }) => carried(axesOver({ middle }, facing).toward))).toBe(0);
  });

  test('and many walls would be missing if it went by the north of the place under the eye', () => {
    const wrong = wrongFrom(({ facing, place }) => {
      const length = Math.hypot(...place);
      return axesOver({ middle: pairOf([place[0] / length, place[1] / length, place[2] / length]) }, facing)
        .toward;
    });
    expect(wrong).toBeGreaterThan(walls.length / 20);
  });
});

/** The way that a wall faces, from three of its corners. */
function outOf([a, b, c]: readonly [Spot, Spot, Spot]): Direction {
  const [one, other] = [b, c].map((to) => [to[0] - a[0], to[1] - a[1], to[2] - a[2]] as const) as [
    Spot,
    Spot,
  ];
  const way = cross(one, other);
  const length = Math.hypot(...way);
  return [way[0] / length, way[1] / length, way[2] / length];
}
