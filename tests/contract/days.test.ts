import { expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Orbit, Turn } from '../../contract/places.ts';
import { type Calendar, calendarOf } from '../../contract/time/calendar.ts';
import { addSpan, type ExactDate, type Span } from '../../contract/time/dates.ts';
import { type RecipeFile, readWorld, type World } from '../../contract/world.ts';
import { thingIn } from '../oracles/ground.ts';
import { circleOf, groundAxes, middleOf, starAxes } from '../oracles/pin.ts';
import { precise, toNumber } from '../oracles/precise.ts';
import { turnsSince } from '../oracles/rounds.ts';
import { inDegrees, sideAlong } from '../oracles/sides.ts';
import { inOne } from '../oracles/time.ts';
import { dot, subtract } from '../oracles/vectors.ts';
import { randomWholes } from '../random.ts';
import { leaningWorld } from '../worlds/leaning.ts';
import { materialsOf, tinyWorld, worldIn } from '../worlds/worlds.ts';
import { sound } from './time/made-up.ts';

/* A ground that turns by the day. Its recipe says how long it is from noon to noon, and names one noon. */

const IN_FOUR_DAYS = 'place: { orbit: { radius: 100, period: 4 days, zero: 2000-01-01 00:00 } }';
const BY_DAY = 'turn: { day: 1 day, noon: 2000-01-01 00:00 }';

test('while a ground goes round its lamp once, it turns once more than there are days, or once less', () => {
  const world = worldOf([
    thing('upright', `parent: block:days/all\n${IN_FOUR_DAYS}\nframe: { ${BY_DAY} }`),
    thing(
      'later',
      `parent: block:days/all\n${IN_FOUR_DAYS}\nframe: { turn: { day: 1 day, noon: 2000-01-02 00:00 } }`,
    ),
    thing('upside-down', `parent: block:days/all\n${IN_FOUR_DAYS}\nframe: { lean: { by: 180 }, ${BY_DAY} }`),
  ]);
  // It turns five times in the four days, or three times where it stands upside down. The orbit starts toward x. So the
  // lamp lies on the other side then, and a quarter of the way further round a day later. Upside down, x points there.
  expect(turnOf(world, 'upright')).toEqual({ hours: 19.2, zero: '1999-12-31 14:24:00' });
  expect(turnOf(world, 'later')).toEqual({ hours: 19.2, zero: '2000-01-01 09:36:00' });
  expect(turnOf(world, 'upside-down')).toEqual({ hours: 32, zero: '2000-01-01 00:00:00' });
});

test('the noon is that of the first lamp that anything on the way up goes round', () => {
  // The star lies in the middle of what lies in the middle of all.
  const world = worldOf([
    ...['all', 'inner', 'star'].map((middle) => {
      return thing(`in-${middle}`, `parent: block:days/${middle}\n${IN_FOUR_DAYS}\nframe: { ${BY_DAY} }`);
    }),
    thing('core', `parent: block:days/in-all\nframe: { ${BY_DAY} }`),
    thing(
      'moon',
      `parent: block:days/in-all
place: { orbit: { radius: 1, period: 1 hour, zero: 2000-01-01 00:00 } }
frame: { ${BY_DAY} }`,
    ),
    thing('still', `parent: block:days/moon\nplace: { point: [1, 2, 3] }\nframe: { ${BY_DAY} }`),
  ]);
  for (const name of ['in-all', 'in-inner', 'in-star', 'core', 'moon', 'still']) {
    expect(turnOf(world, name), name).toEqual({ hours: 19.2, zero: '1999-12-31 14:24:00' });
  }
});

test('the lamp stands over longitude 0 at noon, and goes over the ground as its days do, also where they change', () => {
  const [lamp, ball] = ['block:leaning/lamp', 'block:leaning/ball'];
  const random = randomWholes(141n);
  const count = { 'always the same': 0, 'days by keys': 0, 'years by keys': 0, 'both by keys': 0 };
  let furthest = 0;
  for (let round = 0; round < 150; round += 1) {
    const { world, byDay } = leaningWorld(random);
    for (const { of, byLamp } of byDay) {
      const words = `${of} in ${JSON.stringify(world.things)}`;
      const upright = toNumber(dot(starAxes(world, of)[2], circleOf(world, ball)[2]));
      const [turn, year, noon] = [turnIn(world, of), orbitIn(world, ball), byLamp.zero];
      if ('period' in byLamp && 'period' in year) {
        const [once, mean, whole] = [periodOf(turn), byLamp.period, year.period].map(inOne) as [
          bigint,
          bigint,
          bigint,
        ];
        // The nearest whole number to a fraction lies no further from it than a half.
        const turns = upright > 0 ? whole + mean : whole - mean;
        const off = once * turns - mean * whole;
        expect(2n * (off < 0n ? -off : off), words).toBeLessThanOrEqual(turns);
        count['always the same'] += 1;
      } else {
        count['keys' in byLamp ? ('keys' in year ? 'both by keys' : 'days by keys') : 'years by keys'] += 1;
      }

      // In the mean over its rounds the lamp goes over the ground once a day, toward the west. The moon is so near to its
      // ball that both have their noon at once. So the lamp is looked at from the ball.
      const strays = (date: ExactDate) => {
        const { over, under } = turnsSince(byLamp, date);
        const sinceNoon = (360 * Number(((over % under) * 2n ** 60n) / under)) / 2 ** 60;
        return Math.abs(asLongitude(placeUnder(world, of, lamp, date, ball)[0] + sinceNoon));
      };
      expect(strays(noon), words).toBeLessThan(1e-9);
      const stray = 2 * (strayOf(upright) + aheadOn(year));
      const shortest = 'keys' in turn ? turn.keys.map(({ period }) => period) : [turn.period];
      const once = Math.min(...shortest.map((period) => Number(inOne(period))));
      for (let other = 0; other < 5; other += 1) {
        const date = addSpan(noon, { days: random(-40, 40), nanoseconds: random(0, 86_400_000_000_000) });
        const turned = toNumber(precise(turnsSince(turn, date)));
        // Each period may be off by half a nanosecond, and that adds up from turn to turn.
        expect(strays(date), words).toBeLessThan(stray + (Math.abs(turned) * 180) / once + 1e-9);
        if (stray < 90) furthest = Math.max(furthest, strays(date) / stray);
      }
    }
  }
  expect(Math.min(...Object.values(count))).toBeGreaterThan(30);
  // It strays as far as that, so nothing less can be promised.
  expect(furthest).toBeGreaterThan(0.95);
});

test('at twelve the sun of the first tiny world stands over about longitude 0, in June and in December', () => {
  const world = tinyWorld('one');
  const [sun, home] = ['block:one/sun', 'block:one/home'];
  const stray = 2 * strayOf(toNumber(dot(starAxes(world, home)[2], circleOf(world, home)[2])));
  expect(stray).toBeCloseTo(4.916, 3);
  for (const [words, north] of [
    ['2000-06-21 12:00', 23.4],
    ['2000-12-21 12:00', -23.4],
    ['1000-06-21 12:00', 23.4],
    ['1000-12-21 12:00', -23.4],
  ] as const) {
    const date = sound(calendarIn(world).read(words)).from;
    const [longitude, latitude] = placeUnder(world, home, sun, date);
    expect(Math.abs(longitude), words).toBeLessThan(stray);
    expect(Math.abs(latitude - north), words).toBeLessThan(1);
  }
});

test('an orbit may be counted from an instant that is in doubt by ten degrees of it, and by no more', () => {
  const faultsOf = (period: string) => {
    const place = `place: { orbit: { radius: 9, period: ${period}, zero: 1900 } }`;
    const files = filesOf([thing('slow', `parent: block:days/all\n${place}`)]);
    return (readWorld(files).faults ?? []).map(({ said }) => said);
  };
  // The year 1900 has 365 days, so its middle is in doubt by 182.5 of them. Thirty-six times that are 6570 days.
  expect(faultsOf('6570 days')).toEqual([]);
  expect(faultsOf('6569.999 days')).toEqual([
    expect.stringMatching(/^"zero" is 1900\. That is in doubt .* is 1900-07-02 12:00:00\.$/),
  ]);
});

/**
 * How far a lamp strays at most, to either side, from where it would stand if it went along the sky at one speed, in
 * degrees. Its way lies askew over the ground, so it is ahead in one part of the year and behind in another. Take the
 * angle between the two. The tangent of its half, squared, is the sine of the most that the lamp strays.
 */
function strayOf(cosine: number): number {
  return (Math.asin((1 - Math.abs(cosine)) / (1 + Math.abs(cosine))) * 180) / Math.PI;
}

/**
 * How far something on an orbit is ahead at most, and behind, of where it would be if it went round evenly, in degrees. It is
 * so where it goes round just as fast as in the mean.
 */
function aheadOn({ eccentricity = 0 }: Orbit): number {
  if (eccentricity === 0) return 0;
  const narrow = Math.sqrt(1 - eccentricity ** 2);
  const [sine, cosine] = [Math.sin, Math.cos].map((of) =>
    of(Math.acos((1 - Math.sqrt(narrow)) / eccentricity)),
  ) as [number, number];
  const [seen, inMean] = [
    Math.atan2(narrow * sine, cosine - eccentricity),
    Math.atan2(sine, cosine) - eccentricity * sine,
  ];
  return ((seen - inMean) * 180) / Math.PI;
}

/** The longitude and the latitude of a ground over which a lamp stands, as seen from the middle of that or of another. */
function placeUnder(world: World, id: Id, lamp: Id, date: ExactDate, from = id) {
  const way = subtract(middleOf(world, lamp, date), middleOf(world, from, date));
  const [x, y, z] = groundAxes(world, id, date);
  const over = [dot(way, x), dot(way, y), dot(way, z)] as const;
  return inDegrees(sideAlong(over, over));
}

function turnOf(world: World, name: string) {
  const turn = turnIn(world, `block:days/${name}`);
  return { hours: Number(inOne(periodOf(turn))) / 3.6e12, zero: calendarIn(world).inWords(turn.zero) };
}

function turnIn(world: World, id: Id) {
  const { turn } = thingIn(world, id).frame;
  if (!turn) throw new Error(`"${id}" does not turn.`);
  return turn;
}

function orbitIn(world: World, id: Id): Orbit {
  const { place } = thingIn(world, id);
  if (!place || !('orbit' in place)) throw new Error(`"${id}" goes round nothing.`);
  return place.orbit;
}

function periodOf(turn: Turn): Span {
  if (!('period' in turn)) throw new Error('This turns by keys.');
  return turn.period;
}

/** Degrees as a longitude, from -180 up to 180. */
function asLongitude(degrees: number): number {
  return ((((degrees + 180) % 360) + 360) % 360) - 180;
}

function calendarIn({ release }: World): Calendar {
  return sound(calendarOf(release.calendar));
}

function worldOf(things: readonly string[]): World {
  return worldIn(filesOf(things));
}

/** The recipes of a world with these things in it. In the middle of the middle of all lies what is a star in the end. */
function filesOf(things: readonly string[]): readonly RecipeFile[] {
  const text = [
    `
release: days
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1, largest: 1e6 }
account: made up
first view: { chosen: block:days/all, angles: { stars: [0, 0] }, width: 100 }
`,
    `
source: block:days/source
title: Worked by hand
licence: made for a test
credit: Nobody
`,
    thing('all', ''),
    thing('inner', 'parent: block:days/all'),
    thing('star', 'parent: block:days/inner'),
    `
part: body
of: block:days/star
phases:
  - { radius: 1, look: cloud, material: gas }
  - { date: 2000-06-01, takes: 1 day, radius: 1, look: star, material: plasma, light: { watts: 1, kelvin: 5800 } }
evidence: [{ source: block:days/source, sure: made up }]
`,
    ...things,
  ].join('---');
  return [{ path: 'days.yaml', text }, materialsOf('block:days/source', 'gas', 'plasma')];
}

function thing(name: string, rest: string): string {
  return `
thing: block:days/${name}
names: [{ name: ${name}, language: en }]
life: { start: 1800-01-01 00:00 }
${rest}
rank: 1
evidence: [{ source: block:days/source, sure: made up }]
`;
}
