import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { randomWholes } from '../random.ts';
import { materialsOf, tinyWorld, worldIn } from '../worlds/worlds.ts';
import { carried, plateUnder } from './plates.ts';
import { inDegrees, side } from './sides.ts';

/*
 * A ball with two plates, worked out by hand. The wide one goes 10 degrees eastward each day for ten days, from 1 to 11
 * January 2000. The small one lies on it, and rests. The ice and the border lie over both, and carry nothing.
 */
const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e6 }
account: made up
first view: { chosen: block:hand/ball, angles: { stars: [0, 0] }, width: 100 }
---
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
---
thing: block:hand/ball
names: [{ name: ball, language: en }]
life: { start: 1999-01-01 00:00 }
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
---
part: body
of: block:hand/ball
phases: [{ radius: 10, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
---
part: map on a globe
of: block:hand/ball
life: { start: 1999-06-01 00:00 }
detail: 1
plates:
  - { name: wide, pole: [0, 90], turns: [{ date: 2000-01-01 00:00, by: 0 }, { date: 2000-01-11 00:00, by: 100 }] }
  - { name: small, pole: [0, 90], turns: [{ date: 2000-01-01 00:00, by: 0 }] }
  - name: rolling
    turns:
      - { date: 2000-01-01 00:00, pole: [0, 90], by: 90 }
      - { date: 2000-01-11 00:00, pole: [90, 0], by: 90 }
      - { date: 2000-01-21 00:00, pole: [90, 0], by: 290 }
layers:
  - name: land
    look: land
    change: moves
    keys:
      - shapes: [{ plate: wide, outline: [[-30, -40], [60, -40], [60, 50], [-30, 50]] }]
      - date: 2000-01-08 00:00
        shapes: [{ plate: wide, outline: [[-30, -40], [20, -40], [20, 50], [-30, 50]] }]
  - name: islands
    look: land
    change: moves
    keys: [{ shapes: [{ plate: small, outline: [[40, 0], [50, 0], [50, 10], [40, 10]] }] }]
  - name: ice
    look: ice
    change: jumps
    keys: [{ shapes: [{ plate: none, outline: [[-60, -60], [80, -60], [80, 60], [-60, 60]] }] }]
  - name: border
    look: line
    shown: when asked
    change: moves
    keys: [{ shapes: [{ plate: small, outline: [[-60, -60], [80, -60], [80, 60], [-60, 60]] }] }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
  },
  materialsOf('block:hand/source', 'rock'),
]);
const BALL = 'block:hand/ball';
const midnight = (day: number) => ({ day, nanoseconds: 0 });

test('a plate carries a place eastward about its pole, and back again', () => {
  const east = (day: number, plate?: string) => {
    return inDegrees(carried(HAND, BALL, side([10, 20]), plate, midnight(day)));
  };
  expect(east(-9, 'wide')).toEqual(near([10, 20]));
  expect(east(5, 'wide')).toEqual(near([60, 20]));
  expect(east(10, 'wide')).toEqual(near([110, 20]));
  expect(east(200, 'wide')).toEqual(near([110, 20]));
  expect(east(5, 'small')).toEqual(near([10, 20]));
  expect(east(5)).toEqual(near([10, 20]));
  const back = carried(HAND, BALL, side([60, 20]), 'wide', midnight(5), 'back');
  expect(inDegrees(back)).toEqual(near([10, 20]));
  expect(() => east(5, 'narrow')).toThrow('No map of "block:hand/ball" has a plate "narrow".');
});

test('right at a pole, a longitude says which way is up, and the plate carries that along', () => {
  const at = (place: Pair, day: number, way: 'there' | 'back' = 'there') => {
    return inDegrees(carried(HAND, BALL, side(place), 'wide', midnight(day), way));
  };
  // This plate turns about the pole itself, by ten degrees each day.
  expect(at([30, 90], 5)).toEqual(near([80, 90]));
  expect(at([80, 90], 5, 'back')).toEqual(near([30, 90]));
  expect(at([30, -90], 5)).toEqual(near([80, -90]));
});

test('between two poles a plate goes the shortest way, about a pole of its own', () => {
  const at = (place: Pair, day: number, way: 'there' | 'back' = 'there') => {
    return inDegrees(carried(HAND, BALL, side(place), 'rolling', midnight(day), way));
  };
  // The first turn takes [0, 0] to [90, 0], and the second takes it to the south pole.
  expect(at([0, 0], -5)).toEqual(near([90, 0]));
  expect(at([0, 0], 0)).toEqual(near([90, 0]));
  expect(at([0, 0], 10)[1]).toBeCloseTo(-90, 6);
  // From the one to the other it is a third of a turn about the way (1, -1, 1). Halfway, the place lies at (1, 2, -2).
  const [across, high] = [Math.atan2(2, 1), Math.asin(-2 / 3)].map((angle) => (angle * 180) / Math.PI);
  expect(at([0, 0], 5)).toEqual(near([across as number, high as number]));
  expect(at([across as number, high as number], 5, 'back')).toEqual(near([0, 0]));
  // What lies at the pole of that way keeps still all along.
  const pole = (Math.asin(Math.sqrt(1 / 3)) * 180) / Math.PI;
  for (const day of [0, 2, 7, 10]) expect(at([-135, pole], day)).toEqual(near([-45, pole]));
  // The last two share a pole, so it goes on by the whole 200 degrees, and not by 160 the other way round.
  expect(at([90, 0], 15)).toEqual(near([90, 0]));
  expect(at([0, 0], 15)).toEqual(near([-180, 10]));
  expect(at([0, 0], 20)).toEqual(near([0, 70]));
});

describe('the plate under a place', () => {
  test.for<[place: Pair, day: number, plate: string | undefined, why: string]>([
    [[0, 0], 0, 'wide', 'the ice above it carries nothing, and nobody asked for the border'],
    [[45, 5], 0, 'small', 'the islands lie higher than the land'],
    [[70, 0], 0, undefined, 'only the ice lies there'],
    [[0, 0], 4, undefined, 'the land has gone on by 40 degrees'],
    [[70, 0], 4, 'wide', 'the land has come there'],
    [[45, 5], 4, 'small', 'the islands rest'],
    [[110, 0], 6, 'wide', 'the first key is in force'],
    [[120, 0], 7, undefined, 'the second key is in force, and the land has lost its east'],
    [[80, 0], 7, 'wide', 'the rest of the land is there'],
    [[0, 0], -300, undefined, 'the map is not there yet'],
  ])('at %j on day %i it is %s: %s', ([place, day, plate]) => {
    expect(plateUnder(HAND, BALL, side(place), midnight(day))).toBe(plate);
  });

  test('stays under a place that it carries, in the first tiny world', () => {
    const world = tinyWorld('one');
    const home = 'block:one/home';
    const random = randomWholes(47n);
    const found = new Set<string | undefined>();
    // The older of the two keys of the land is in force from here to the start of the map.
    const [first, last] = [-146_000_000_000, -5_000_000];
    for (let round = 0; round < 200; round += 1) {
      const [date, other] = [midnight(random(first, last)), midnight(random(first, last))];
      const place = side([random(-180_000, 180_000) / 1000, random(-90_000, 90_000) / 1000]);
      const plate = plateUnder(world, home, place, date);
      found.add(plate);
      if (plate === undefined) continue;
      const rest = carried(world, home, place, plate, date, 'back');
      expect(plateUnder(world, home, carried(world, home, rest, plate, other), other)).toBe(plate);
    }
    expect(found).toEqual(new Set(['north', 'south', undefined]));
  });
});

/** The same numbers, as near as ordinary numbers come. */
function near(numbers: readonly number[]): unknown {
  return numbers.map((number) => expect.closeTo(number, 11));
}
