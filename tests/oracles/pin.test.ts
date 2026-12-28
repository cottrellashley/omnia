import { describe, expect, test } from 'vitest';
import type { Pair } from '../../contract/places.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { sound } from '../contract/time/made-up.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';
import {
  type ExactPair,
  eyeOf,
  groundToStars,
  middleOf,
  onGround,
  pinOf,
  seen,
  starAxes,
  starsToGround,
} from './pin.ts';
import { precise, root, toNumber } from './precise.ts';
import { type Axes, dot, subtract, type Vector } from './vectors.ts';

/*
 * A world whose places can be worked out by hand. The ball turns once a day, and faces along x at every midnight. All
 * that goes round goes round in four days. Both plates come to rest on 11 January 2000, ten days after they lay a
 * quarter of a turn away.
 */
const HAND = worldIn([
  {
    path: 'by-hand.yaml',
    text: [
      `
release: hand
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e6 }
account: made up
first view: { chosen: block:hand/ball, angles: { stars: [0, 0] }, width: 100 }
`,
      `
source: block:hand/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
      thing('all', ''),
      thing('mark', 'parent: block:hand/all\nplace: { point: [1000, 20, -3] }'),
      thing(
        'round',
        'parent: block:hand/mark\nplace: { orbit: { radius: 100, period: 4 days, zero: 2000-01-01 00:00 } }',
      ),
      thing(
        'tipped',
        `parent: block:hand/mark
place: { orbit: { radius: 100, period: 4 days, zero: 2000-01-01 00:00, lean: { by: 90, toward: 90 } } }`,
      ),
      thing('leaning', 'parent: block:hand/all\nframe: { lean: { by: 90, toward: 0 } }'),
      thing('above', 'parent: block:hand/leaning\nplace: { point: [5, 6, 7] }'),
      thing('ball', 'parent: block:hand/all\nframe: { turn: { period: 1 day, zero: 2000-01-01 00:00 } }'),
      thing('east', 'parent: block:hand/ball\nplace: { ground: [90, 0], height: 2 }'),
      thing('north', 'parent: block:hand/ball\nplace: { ground: [0, 90] }'),
      thing('town', 'parent: block:hand/ball\nplace: { ground: [0, 0], plate: level }'),
      thing('house', 'parent: block:hand/town\nplace: { ground: [90, 0], height: 1, plate: level }'),
      thing('model', 'parent: block:hand/town'),
      ball('ball', 10),
      ball('model', 0.1),
      `
part: map on a globe
of: block:hand/ball
detail: 1
plates:
  - { name: level, pole: [0, 90], turns: [{ date: 2000-01-01 00:00, by: 90 }, { date: 2000-01-11 00:00, by: 0 }] }
  - { name: steep, pole: [0, 0], turns: [{ date: 2000-01-01 00:00, by: 90 }, { date: 2000-01-11 00:00, by: 0 }] }
layers: [{ name: land, look: land, change: jumps, keys: [{ shapes: [] }] }]
evidence: [{ source: block:hand/source, sure: made up }]
`,
    ].join('---'),
  },
]);

function ball(of: string, radius: number): string {
  return `
part: body
of: block:hand/${of}
phases: [{ radius: ${radius}, look: plain, material: rock }]
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

function thing(name: string, rest: string): string {
  return `
thing: block:hand/${name}
names: [{ name: ${name}, language: en }]
life: { start: 1999-01-01 00:00 }
${rest}
rank: 1
evidence: [{ source: block:hand/source, sure: made up }]
`;
}

const HALF = 10 * Math.SQRT1_2;

test('a point keeps still, and what goes round it goes eastward', () => {
  expectAt('mark', '2000-01-01 00:00', [1000, 20, -3]);
  expectAt('round', '2000-01-01 00:00', [1100, 20, -3]);
  expectAt('round', '2000-01-02 00:00', [1000, 120, -3]);
  expectAt('round', '2000-01-03 00:00', [900, 20, -3]);
  expectAt('round', '1999-12-31 00:00', [1000, -80, -3]);
});

test('a lean takes up toward its longitude, and what was toward it goes down', () => {
  // Up goes toward y, so y goes down. The circle starts toward x, which lies at right angles to both and stays.
  expectAt('tipped', '2000-01-01 00:00', [1100, 20, -3]);
  expectAt('tipped', '2000-01-02 00:00', [1000, 20, -103]);
  // Up goes toward x, so x goes down, and y stays.
  expectAt('above', '2000-01-01 00:00', [7, 6, -5]);
});

test('the ground turns eastward, and carries what lies on it', () => {
  expectAt('east', '2000-01-01 00:00', [0, 12, 0]);
  expectAt('east', '2000-01-01 06:00', [-12, 0, 0]);
  expectAt('east', '2000-01-01 12:00', [0, -12, 0]);
  expectAt('east', '2000-01-01 18:00', [12, 0, 0]);
  expectAt('north', '2000-01-01 09:00', [0, 0, 10]);
});

test('a plate carries what lies on it at one speed, and rests before and after', () => {
  expectAt('town', '1999-12-25 00:00', [0, 10, 0]);
  expectAt('town', '2000-01-01 00:00', [0, 10, 0]);
  expectAt('town', '2000-01-06 00:00', [HALF, HALF, 0]);
  expectAt('town', '2000-01-11 00:00', [10, 0, 0]);
  expectAt('town', '2000-02-01 00:00', [10, 0, 0]);
  // The house is in the town, and lies on the same ball.
  expectAt('house', '2000-01-01 00:00', [-11, 0, 0]);
  expectAt('house', '2000-01-11 00:00', [0, 11, 0]);
});

test('the pin of a body is its middle, and that of a place lies on the ground', () => {
  const ground: Pair = [90, 0];
  const angles = { stars: [0, 0], ground } as const;
  expectNear(pinOf(HAND, viewOf('round', '2000-01-02 00:00', {})), [1000, 120, -3]);
  expectNear(pinOf(HAND, viewOf('ball', '2000-01-01 06:00', { angles })), [0, 0, 0]);
  const place = { pin: { follows: 'place' }, angles } as const;
  expectNear(pinOf(HAND, viewOf('ball', '2000-01-01 06:00', place)), [-10, 0, 0]);
  // For something on the ground, it is the ground that it lies on.
  expectNear(pinOf(HAND, viewOf('house', '2000-01-01 06:00', place)), [-10, 0, 0]);
});

test('a pin rides its plate from where it lay on the date of the ride', () => {
  // This plate turns about x, from y up to the pole. The place lies at longitude 90 once it has come to rest.
  const riding = (on: string, ground: Pair) => ({
    pin: { follows: 'place', rides: { plate: 'steep', on: dateIn(HAND, on) } } as const,
    angles: { stars: [0, 0], ground } as const,
  });
  const late = riding('2000-01-11 00:00', [90, 0]);
  expectNear(pinOf(HAND, viewOf('ball', '2000-01-11 00:00', late)), [0, 10, 0]);
  expectNear(pinOf(HAND, viewOf('ball', '2000-01-06 00:00', late)), [0, HALF, HALF]);
  expectNear(pinOf(HAND, viewOf('ball', '2000-01-01 00:00', late)), [0, 0, 10]);
  const early = riding('2000-01-01 00:00', [0, 90]);
  expectNear(pinOf(HAND, viewOf('ball', '2000-01-11 00:00', early)), [0, 10, 0]);

  // The eye goes with the place, and looks straight down on it.
  const halfway = eyeOf(HAND, viewOf('ball', '2000-01-06 00:00', late), 'ground');
  expectNear(halfway[0], [-1, 0, 0]);
  expectNear(halfway[1], [0, -Math.SQRT1_2, Math.SQRT1_2]);
  expectNear(halfway[2], [0, Math.SQRT1_2, Math.SQRT1_2]);
  // A view that rides from where the place lies on that day is the same view.
  const again = viewOf('ball', '2000-01-06 00:00', riding('2000-01-06 00:00', [90, 45]));
  expectNear(pinOf(HAND, again), [0, HALF, HALF]);
  expectSameEye(eyeOf(HAND, again, 'ground'), halfway);
  // Over a pole the top of the picture lies away from longitude 0.
  const over = eyeOf(HAND, viewOf('ball', '2000-01-01 00:00', late), 'ground');
  expectNear(over[0], [0, 1, 0]);
  expectNear(over[1], [-1, 0, 0]);
  expectNear(over[2], [0, 0, 1]);
});

test('the eye sees east to the right and north above, from every side of the stars', () => {
  const sees = (stars: Pair, name: string) => {
    const view = viewOf('ball', '2000-01-01 00:00', { angles: { stars } });
    return seen(HAND, view, 'stars', middleOf(HAND, `block:hand/${name}`, view.date));
  };
  expectNear(sees([0, 0], 'east'), [12, 0, 0]);
  expectNear(sees([0, 0], 'north'), [0, 10, 0]);
  expectNear(sees([90, 0], 'east'), [0, 0, 12]);
  expectNear(sees([180, 0], 'east'), [-12, 0, 0]);
  expectNear(sees([0, 90], 'east'), [12, 0, 0]);
  expectNear(sees([0, 90], 'north'), [0, 0, 10]);
  expectNear(sees([0, -90], 'north'), [0, 0, -10]);
});

test('seen against the ground, the ground holds still. Seen against the stars, it turns', () => {
  const sees = (frame: 'stars' | 'ground', time: string) => {
    const view = viewOf('ball', time, { angles: { stars: [0, 0], ground: [0, 0] } });
    return seen(HAND, view, frame, middleOf(HAND, 'block:hand/east', view.date));
  };
  expectNear(sees('ground', '2000-01-01 00:00'), [12, 0, 0]);
  expectNear(sees('ground', '2000-01-01 06:00'), [12, 0, 0]);
  expectNear(sees('stars', '2000-01-01 00:00'), [12, 0, 0]);
  expectNear(sees('stars', '2000-01-01 06:00'), [0, 0, -12]);
});

test('a ball that stands in a town has no ground of its own', () => {
  const date = dateIn(HAND, '2000-01-11 00:00');
  expectAt('model', '2000-01-11 00:00', [10, 0, 0]);
  expectNear(onGround(HAND, 'block:hand/model', { ground: [90, 0] }, date), [0, 10, 0]);
});

test('what goes round in space has no ground', () => {
  const view = viewOf('round', '2000-01-01 00:00', { angles: { stars: [0, 0], ground: [0, 0] } });
  expect(() => eyeOf(HAND, view, 'ground')).toThrow('"block:hand/round" has no ground.');
});

/**
 * A body of each world, a date on which longitude 0 of its ground lies toward x, and the date a quarter of a turn later.
 * They are worked out by hand from the recipes.
 *
 * The first body turns once in 23.9345 hours, and its recipe gives the date. A quarter of a turn is 5 hours, 59 minutes
 * and 1.05 seconds. The second turns once in 31.7 hours. Its recipe gives only a day, 14 October 1066, which stands for
 * noon of that day. Ten turns before it are 13 days and 5 hours, and a quarter is 7 hours, 55 minutes and 30 seconds.
 */
const TURNING = {
  one: { body: 'block:one/home', zero: '2000-01-01 17:19', quarter: '2000-01-01 23:18:01.05' },
  two: { body: 'block:two/सूखा', zero: '1066-10-01 07:00', quarter: '1066-10-01 14:55:30' },
} as const;

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const { body, ...dates } = TURNING[name];
  const [zero, quarter] = [dateIn(world, dates.zero), dateIn(world, dates.quarter)];

  test('the stars and the ground agree at the zero of the turn, and lie 90 degrees apart a quarter later', () => {
    expect(inDegrees(starsToGround(world, body, [30, 20], zero))).toEqual([30, 20]);
    expect(inDegrees(starsToGround(world, body, [30, 20], quarter))).toEqual([-60, 20]);
    expect(inDegrees(groundToStars(world, body, [-60, 20], quarter))).toEqual([30, 20]);
    // The longitudes are counted on past the seam.
    expect(inDegrees(starsToGround(world, body, [-170, 5], quarter))).toEqual([100, 5]);
    expect(inDegrees(groundToStars(world, body, [90, 5], quarter))).toEqual([-180, 5]);
  });

  test('an eye that changes from one frame to the other goes on seeing the same, on any date', () => {
    for (const [date, stars] of randomSides(world, body, 100)) {
      const ground = inDegrees(starsToGround(world, body, stars, date));
      const view = viewOf('', '', { chosen: body, angles: { stars, ground }, date });
      expectSameEye(eyeOf(world, view, 'ground'), eyeOf(world, view, 'stars'));
      const [longitude, latitude] = inDegrees(groundToStars(world, body, ground, date));
      expect([longitude, latitude]).toEqual(stars.map((degrees) => expect.closeTo(degrees, 11)));
    }
  });

  test('the place under the middle of the picture is the one that the ground pair names', () => {
    for (const [date, ground] of randomSides(world, body, 100)) {
      const view = viewOf('', '', { chosen: body, angles: { stars: [0, 0], ground }, date });
      const [right, up, toEye] = seen(world, view, 'ground', onGround(world, body, { ground }, date)).map(
        toNumber,
      );
      expect([right, up]).toEqual([expect.closeTo(0, 40), expect.closeTo(0, 40)]);
      expect(toEye).toBeGreaterThan(0);
    }
  });

  test('what goes round keeps its distance, on any date', () => {
    for (const { id, parent = '', place } of world.things) {
      if (!place || !('orbit' in place)) continue;
      for (const [date] of randomSides(world, body, 5)) {
        const away = subtract(middleOf(world, id, date), middleOf(world, parent, date));
        expect(toNumber(root(dot(away, away))) / place.orbit.radius).toBeCloseTo(1, 14);
      }
    }
  });

  test('the axes of everything lie at right angles', () => {
    for (const { id } of world.things) {
      const axes = starAxes(world, id);
      expect(axes.map((a) => axes.map((b) => toNumber(dot(a, b))))).toEqual(
        axes.map((a) => axes.map((b) => expect.closeTo(a === b ? 1 : 0, 60))),
      );
    }
  });
});

function expectAt(name: string, date: string, expected: readonly number[]): void {
  expectNear(middleOf(HAND, `block:hand/${name}`, dateIn(HAND, date)), expected);
}

/** Compares a vector with one that is written in ordinary numbers, as far as those go. */
function expectNear(vector: Vector, expected: readonly number[]): void {
  expect(vector.map(toNumber)).toEqual(expected.map((length) => expect.closeTo(length, 13)));
}

function expectSameEye(eye: Axes, other: Axes): void {
  for (const [at, axis] of eye.entries()) expectNear(axis, (other[at] ?? []).map(toNumber));
}

function inDegrees([longitude, latitude]: ExactPair): Pair {
  return [toNumber(precise(longitude)), toNumber(precise(latitude))];
}

function viewOf(chosen: string, date: string, rest: Partial<View>): View {
  return {
    release: 'hand',
    chosen: `block:hand/${chosen}`,
    pin: { follows: 'body' },
    angles: { stars: [0, 0] },
    width: 100,
    date: date === '' ? { day: 0, nanoseconds: 0 } : dateIn(HAND, date),
    pace: STILL,
    layers: [],
    marks: [],
    ...rest,
  };
}

function dateIn({ release }: World, words: string): ExactDate {
  return sound((sound(calendarOf(release.calendar)) as Calendar).read(words)).from;
}

/** Random dates from the last start of a phase of a body to the present, each with a random side of it. */
function randomSides(world: World, body: string, count: number): [date: ExactDate, side: Pair][] {
  const whole = randomWholes(3n);
  const from = world.things.find(({ id }) => id === body)?.life.start.date.day ?? 0;
  return Array.from({ length: count }, () => [
    { day: whole(from + 1, world.release.present.day), nanoseconds: whole(0, 86_400_000_000_000) },
    [whole(-180_000, 180_000) / 1000, whole(-89_000, 89_000) / 1000],
  ]);
}
