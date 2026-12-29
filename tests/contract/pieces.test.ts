import { describe, expect, test } from 'vitest';
import type { Ground } from '../../contract/ground.ts';
import type { Pair } from '../../contract/places.ts';
import { readWorld } from '../../contract/world.ts';
import { placeFrom, randomPlace } from '../cook/shapes.ts';
import { heightOf } from '../oracles/heights.ts';
import { randomWholes } from '../random.ts';

/* What pieces of ground ask of one another, and of all that is placed on them. */

const RADIUS = 6e6;

/** A place on the sheet of a piece: so many metres from its middle, along a way from north toward east. */
interface OnSheet {
  readonly way: number;
  readonly far: number;
}

/** The place on the ball under a place of a sheet, by the rules of triangles on a ball. */
function onBall(middle: Pair, { way, far }: OnSheet): Pair {
  return placeFrom(middle, way, (Math.atan(far / RADIUS) * 180) / Math.PI);
}

const metresOf = ({ way, far }: OnSheet) => {
  const turn = (way * Math.PI) / 180;
  return [far * Math.sin(turn), far * Math.cos(turn)] as const;
};

describe('what is placed on a piece of ground', () => {
  test('is told of where it lies more than a metre under that ground or over it, and nowhere else', () => {
    const random = randomWholes(1000n);
    for (let round = 0; round < 12; round += 1) {
      const middle = randomPlace(random);
      const rows = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => random(-400, 900) / 10));
      const ground = { across: 1000, detail: 1, heights: { apart: 200, rows } };
      const ofTown = rows[3]?.[3] as number;
      const placed = Array.from({ length: 40 }, () => {
        const spot = { way: random(0, 3600) / 10, far: random(0, 700) };
        const there = heightOf(ground as unknown as Ground, ofTown, metresOf(spot));
        // No nearer to a metre than anybody could count.
        const off =
          (random(0, 2) * 2 - 1) * (random(0, 2) === 0 ? random(0, 95) / 100 : random(105, 4000) / 100);
        return { spot, height: there + off, isWrong: spot.far <= 500 && Math.abs(off) > 1 };
      });
      const things = placed.map(({ spot, height }, at) => {
        return thing(`x${at}`, { ground: onBall(middle, spot), height });
      });
      const told = faultsIn([
        thing('town', { ground: middle, height: ofTown }),
        piece('town', ground),
        ...things,
      ]);
      expect(told).toHaveLength(placed.filter(({ isWrong }) => isWrong).length);
      expect(told.filter((said) => !said.includes('A height counts from the ball'))).toEqual([]);
    }
  });

  test('stands on the ground that is there where it gives no height, and on the ball where none is', () => {
    const random = randomWholes(1003n);
    for (let round = 0; round < 12; round += 1) {
      const middle = randomPlace(random);
      const rows = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => random(-400, 900) / 10));
      const ground = { across: 1000, detail: 1, heights: { apart: 200, rows } };
      const spots = Array.from({ length: 40 }, () => ({ way: random(0, 3600) / 10, far: random(0, 700) }));
      const heights = heightsIn([
        thing('town', { ground: middle }),
        piece('town', ground),
        ...spots.map((spot, at) => thing(`x${at}`, { ground: onBall(middle, spot) })),
      ]);
      const ofTown = rows[3]?.[3] as number;
      expect(heights.get('town') ?? 0).toBeCloseTo(ofTown, 9);
      for (const [at, spot] of spots.entries()) {
        const there =
          spot.far < 500 ? heightOf(ground as unknown as Ground, ofTown, metresOf(spot)) : undefined;
        if (there === undefined) expect(heights.get(`x${at}`)).toBeUndefined();
        else expect(heights.get(`x${at}`)).toBeCloseTo(there, 6);
      }
    }
  });

  test('lies as high as a town that is level, and stays where it is while that town is not there', () => {
    const [town, ground] = [thing('town', { ground: [10, 50], height: 40 }), piece('town', { across: 1000 })];
    const x = (place: object, more = {}) => thing('x', { ground: [10.001, 50], ...place }, more);
    expect(heightsIn([town, ground, x({})]).get('x')).toBe(40);
    expect(heightsIn([town, ground, x({ height: 39.5 })]).get('x')).toBe(39.5);
    const later = { ...ground, life: { start: 1500 } };
    expect(heightsIn([town, later, x({}, { life: { start: 1200, end: 1400 } })]).get('x')).toBeUndefined();
    expect(heightsIn([town, ground, x({ ground: [10.1, 50] })]).get('x')).toBeUndefined();
  });

  test('is told of where it would stand on two grounds of two heights, one after the other', () => {
    const towns = (height: number) => [
      thing('old', { ground: [10, 50], height: 40 }),
      { ...piece('old', { across: 1000 }), life: { start: 1000, end: 1500 } },
      thing('new', { ground: [10, 50], height }),
      { ...piece('new', { across: 1000 }), life: { start: 1500 } },
    ];
    const x = thing('x', { ground: [10.001, 50] });
    expect(faultsIn([...towns(40.5), x])).toEqual([]);
    const told = faultsIn([...towns(44), x]);
    expect(told).toHaveLength(1);
    expect(told[0]).toContain('that of "block:pieces/old" at 40 m, and that of "block:pieces/new" at 44 m.');
    expect(faultsIn([...towns(44), { ...x, life: { start: 1600 } }])).toEqual([]);
  });

  test('is held only against the ground that carries it, and that is there while it is', () => {
    const [town, ground] = [thing('town', { ground: [10, 50], height: 40 }), piece('town', { across: 1000 })];
    const low = (more: object) => thing('x', { ground: [10.001, 50], height: 0 }, more);
    expect(faultsIn([town, ground, low({})])).toHaveLength(1);
    expect(
      faultsIn([town, { ...ground, life: { start: 1500 } }, low({ life: { start: 1200, end: 1400 } })]),
    ).toEqual([]);
    expect(faultsIn([town, ground, { ...low({}), place: { ground: [10.1, 50] } }])).toEqual([]);
  });

  test('may lie high over it where it faces sideways, because it is in a wall then', () => {
    const [town, ground] = [thing('town', { ground: [10, 50], height: 40 }), piece('town', { across: 1000 })];
    const brick = (height: number, more: object) => {
      return thing('brick', { ground: [10.001, 50], height, ...more }, { material: 'rock' });
    };
    expect(faultsIn([town, ground, brick(54, { faces: 90 })])).toEqual([]);
    expect(faultsIn([town, ground, brick(54, {})])).toHaveLength(1);
    // A wall does not go down into the ground.
    expect(faultsIn([town, ground, brick(38, { faces: 90 })])).toHaveLength(1);
  });
});

describe('two pieces that share ground', () => {
  /** A town with a piece of ground, at some place of the ball. */
  const town = (name: string, middle: Pair, more: object = {}, place: object = {}) => [
    thing(name, { ground: middle, ...place }),
    piece(name, { across: 1000, ...more }),
  ];
  /** Whether two headings say the same, and if not, which one the second piece is told to have. */
  const toldHeading = (records: readonly object[]) => {
    const said = faultsIn(records);
    expect(said.length).toBeLessThan(2);
    return said[0] === undefined ? undefined : Number(/Give this "heading: ([\d.]+)"/.exec(said[0])?.[1]);
  };

  test('look the same way, to within 5 degrees', () => {
    const random = randomWholes(1001n);
    for (let round = 0; round < 60; round += 1) {
      const [middle, heading, off] = [randomPlace(random), random(0, 360), random(-180, 180)];
      const near = placeFrom(middle, random(0, 360), 0.001);
      if (Math.abs(middle[1]) > 89.9 || Math.abs(off) === 5) continue;
      const told = toldHeading([
        ...town('one', middle, { heading }),
        ...town('two', near, { heading: (heading + off + 360) % 360 }),
      ]);
      if (Math.abs(off) < 5) expect(told).toBeUndefined();
      else expect(Math.abs((told as number) - heading) % 360).toBeLessThan(0.2);
    }
  });

  test('look the same way over a pole only where their headings differ', () => {
    // North of the one is south of the other.
    const over = (heading: number) =>
      toldHeading([...town('one', [20, 89.997]), ...town('two', [-160, 89.997], { heading })]);
    expect(over(0)).toBe(180);
    expect(over(180)).toBeUndefined();
  });

  test('may be anything where they do not meet: beside each other, at other dates, or on another plate', () => {
    const wrong = { heading: 90, heights: { apart: 500, rows: Array(3).fill([99, 99, 99]) } };
    // A thousandth of a degree is 105 m here, so a place 0.0096 degrees off lies 1,005 m away.
    expect(faultsIn([...town('one', [10, 0]), ...town('two', [10.0096, 0], wrong, { height: 99 })])).toEqual(
      [],
    );
    expect(
      faultsIn([...town('one', [10, 0]), ...town('two', [10.0095, 0], wrong, { height: 99 })]),
    ).toHaveLength(1);
    const lives = [{ life: { start: 1000, end: 1500 } }, { ...wrong, life: { start: 1500 } }] as const;
    expect(
      faultsIn([...town('one', [10, 0], lives[0]), ...town('two', [10, 0], lives[1], { height: 99 })]),
    ).toEqual([]);
  });

  test('cover a wide ground without a gap, hill or plain, and are told of the one that lies too high', () => {
    // As wide as a piece may be, and so near to each other that the corners between four of them are covered.
    const [across, apart, step] = [6e5, 4.2e5, 2e4];
    const half = Math.ceil(across / 2 / step);
    for (const latitude of [0, 44, -40]) {
      const middle: Pair = [30, latitude];
      const places = [-1, 0, 1].flatMap((east) =>
        [-1, 0, 1].map((north) => [east * apart, north * apart] as const),
      );
      const middles = places.map(([east, north]) => {
        return onBall(middle, {
          way: (Math.atan2(east, north) * 180) / Math.PI,
          far: Math.hypot(east, north),
        });
      });
      /** One wide hill, told by how far a place lies from the middle of all, over ground that goes up and down. */
      const hill = ([longitude, latitude]: Pair) => {
        return 90 + 70 * Math.sin(latitude * 9) + 40 * Math.cos(longitude * 7);
      };
      const records = (lift: number) =>
        middles.flatMap((own, at) => {
          const rows = Array.from({ length: 2 * half + 1 }, (_, row) => {
            return Array.from({ length: 2 * half + 1 }, (_, column) => {
              const [east, north] = [(column - half) * step, (half - row) * step];
              const place = onBall(own, {
                way: (Math.atan2(east, north) * 180) / Math.PI,
                far: Math.hypot(east, north),
              });
              return hill(place) + (at === 8 ? lift : 0);
            });
          });
          const more = { across, heights: { apart: step, rows } };
          return town(`t${at}`, own, more, { height: rows[half]?.[half] });
        });
      expect(faultsIn(records(0)), `${latitude}`).toEqual([]);
      const told = faultsIn(records(100));
      expect(told).toHaveLength(1);
      expect(told[0]).toContain('the two give different heights');
    }
  });
});

test('a real map is not clean, and what a careful survey still gives is no fault', () => {
  const house = (east: number, more: object = {}) => ({
    style: 'hut',
    outline: [
      [east, 0],
      [east + 10, 0],
      [east + 10, 10],
      [east, 10],
    ],
    height: 5,
    ...more,
  });
  const ground = {
    across: 1000,
    styles: [{ name: 'hut', walls: 'plain', roof: { shape: 'flat', look: 'plain' } }],
    layers: [{ name: 'field', look: 'field', shapes: [strip(30, 5), strip(0.02, 0.01)] }],
    buildings: [
      // One that stands 40 cm in its neighbour, and one whose yard touches one wall and lies over another.
      house(0),
      house(9.6),
      house(40, { yards: [strip(6, 3, 40).outline, strip(3, 2, 47.2).outline] }),
      // One after another in one place, one on top of another, and one that two maps have.
      house(80, { life: { start: 1000, end: 1200 } }),
      house(80, { life: { start: 1200 } }),
      house(80, { from: 5, height: 9 }),
      house(120),
      house(120),
    ],
  };
  expect(faultsIn([thing('town', { ground: [10, 50] }), piece('town', ground)])).toEqual([]);
});

/** A patch that is so long and so wide. */
function strip(long: number, wide: number, east = 0) {
  return {
    outline: [
      [east, 3],
      [east + long, 3],
      [east + long, 3 + wide],
      [east, 3 + wide],
    ],
  };
}

/** What the check says of a ball with some things on it. All of them are there from the year 1000 on. */
function faultsIn(records: readonly object[]): string[] {
  const { faults = [] } = readWith(records);
  return faults.map(({ said }) => said);
}

/** How high each of the things lies that a ball has on it, by its name. */
function heightsIn(records: readonly object[]): ReadonlyMap<string, number | undefined> {
  const { world, faults } = readWith(records);
  if (!world) throw new Error(faults.map(({ said }) => said).join('\n'));
  return new Map(
    world.things.map(({ id, place }) => [
      id.slice('block:pieces/'.length),
      place && 'ground' in place ? place.height : undefined,
    ]),
  );
}

function readWith(records: readonly object[]) {
  return readWorld([
    { path: 'ball.yaml', text: BALL },
    { path: 'rest.json', text: JSON.stringify(records) },
  ]);
}

const evidence = [{ source: 'block:pieces/source', sure: 'made up' }];

function thing(name: string, place: object, more: object = {}) {
  return {
    thing: `block:pieces/${name}`,
    names: [{ name, language: 'en' }],
    life: { start: 1000 },
    parent: 'block:pieces/ball',
    place,
    rank: 1,
    evidence,
    ...more,
  };
}

function piece(of: string, more: object) {
  return { part: 'ground', of: `block:pieces/${of}`, detail: 1, evidence, ...more };
}

const BALL = `
release: pieces
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e15 }
account: made up
first view: { chosen: block:pieces/ball, angles: { stars: [0, 0] }, width: 1e7 }
---
source: block:pieces/source
title: Made up
licence: made for a test
credit: Nobody
---
thing: block:pieces/ball
names: [{ name: Ball, language: en }]
life: { start: 1 }
rank: 1
evidence: [{ source: block:pieces/source, sure: made up }]
---
part: body
of: block:pieces/ball
phases: [{ radius: ${RADIUS}, look: rock, material: rock }]
evidence: [{ source: block:pieces/source, sure: made up }]
---
material: rock
names: [{ name: Rock, language: en }]
states: [{ state: solid }]
evidence: [{ source: block:pieces/source, sure: made up }]
`;
