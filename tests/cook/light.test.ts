import { describe, expect, test } from 'vitest';
import { lightAt } from '../../contract/light.ts';
import type { Id } from '../../contract/names.ts';
import type { LightFrom } from '../../contract/outside.ts';
import type { Swarm } from '../../contract/swarms.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { outsideOf } from '../../cook/outside/outside.ts';
import { midnight } from '../oracles/by-hand.ts';
import { ballAt } from '../oracles/ground.ts';
import { lightOfAll, lightWithin } from '../oracles/light.ts';
import { randomWholes } from '../random.ts';
import { materialsOf, tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';

/* All the light of a thing as one lamp, held against every lamp in it counted one by one. */

/** A year in space with these recipes in it. Each of them is a thing with parts. */
function yearWith(...recipes: readonly string[]): World {
  return worldIn([
    {
      path: 'year.yaml',
      text: [
        `
release: year
calendar: { name: gregorian, day zero: 2000-01-01 }
present: 2001-01-01
ruler: { smallest: 1e-3, largest: 1e20 }
account: made up
first view: { chosen: block:year/all, angles: { stars: [0, 0] }, width: 100 }
`,
        `
source: block:year/source
title: Made up
licence: made for a test
credit: Nobody
`,
        ...recipes.map((recipe) => `${recipe}\nevidence: [{ source: block:year/source, sure: made up }]\n`),
      ].join('\n---'),
    },
    materialsOf('block:year/source', 'plasma', 'gas'),
  ]);
}

function thing(name: string, rest: string, life = 'start: 2000-01-01 00:00'): string {
  return `
thing: block:year/${name}
names: [{ name: ${name}, language: en }]
rank: 1
life: { ${life} }
${rest}`;
}

function star(name: string, ...phases: readonly string[]): string {
  const all = phases.map((phase) => `  - { look: star, material: plasma, ${phase} }`).join('\n');
  return `
part: body
of: block:year/${name}
phases:
${all}`;
}

const IN_ALL = 'parent: block:year/all\nplace: { point: [100, 0, 0] }';

function lightOf(world: World, name: string): readonly LightFrom[] | undefined {
  return outsideOf(blockOf(world), `block:year/${name}`).light;
}

test('two lamps give as much as both, and jump where one of them comes or goes', () => {
  const world = yearWith(
    thing('all', ''),
    thing('pair', IN_ALL),
    thing('one', 'parent: block:year/pair\nplace: { point: [5, 0, 0] }'),
    star('one', 'radius: 1, light: { watts: 300, kelvin: 3000 }'),
    thing(
      'two',
      'parent: block:year/pair\nplace: { point: [-5, 0, 0] }',
      'start: 2000-01-11 00:00, end: 2000-01-31 00:00',
    ),
    star(
      'two',
      'radius: 1, light: { watts: 100, kelvin: 7000 }',
      'date: 2000-01-16 00:00, takes: 5 days, radius: 1, light: { watts: 700, kelvin: 7000 }',
    ),
  );
  const first = { watts: 300, kelvin: 3000 };
  expect(lightOf(world, 'pair')).toEqual([
    { from: midnight(0), light: first },
    { from: midnight(10), light: { watts: 400, kelvin: 4000 } },
    { from: midnight(15), blends: true, light: { watts: 400, kelvin: 4000 } },
    { from: midnight(20), light: { watts: 1000, kelvin: 5800 } },
    { from: midnight(30), light: first },
  ]);
  // What holds the pair shines as it does. Each of the two is a ball that is its own only lamp.
  expect(lightOf(world, 'all')).toEqual(lightOf(world, 'pair'));
  expect(lightOf(world, 'one')).toBeUndefined();
  expect(lightOf(world, 'two')).toBeUndefined();
});

test('a lamp that something bright goes round has the light of both', () => {
  const world = yearWith(
    thing('all', ''),
    thing('sun', IN_ALL),
    star('sun', 'radius: 1, light: { watts: 300, kelvin: 3000 }'),
    thing('dark', 'parent: block:year/sun\nplace: { point: [5, 0, 0] }'),
    star('dark', 'radius: 1'),
    thing('dwarf', 'parent: block:year/sun\nplace: { point: [50, 0, 0] }'),
    star('dwarf', 'radius: 1, light: { watts: 100, kelvin: 7000 }'),
  );
  expect(lightOf(world, 'sun')).toEqual([{ from: midnight(0), light: { watts: 400, kelvin: 4000 } }]);
  expect(lightOf(world, 'dark')).toBeUndefined();
  // It reaches as far as what goes round it, with all of that. What nothing goes round says no more than its ball.
  const block = blockOf(world);
  expect(outsideOf(block, 'block:year/sun').reach).toBe(51);
  expect(outsideOf(block, 'block:year/dwarf')).not.toHaveProperty('reach');
});

test('what changes the light by less than a thousandth is left out, and what is bright by itself is not', () => {
  const near = (name: string, watts: number, life?: string) => [
    thing(name, 'parent: block:year/many\nplace: { point: [5, 0, 0] }', life),
    star(name, `radius: 1, light: { watts: ${watts}, kelvin: 3000 }`),
  ];
  const world = yearWith(
    thing('all', ''),
    thing('many', IN_ALL),
    ...near('candle', 1, 'start: 2000-01-01 00:00, end: 2000-04-01 00:00'),
    ...near('beacon', 1e6, 'start: 2000-03-01 00:00'),
  );
  // Before the beacon the candle is all there is. Beside it nobody sees it go.
  expect(lightOf(world, 'many')).toEqual([
    { from: midnight(0), light: { watts: 1, kelvin: 3000 } },
    { from: midnight(60), light: { watts: expect.closeTo(1e6, -1), kelvin: expect.closeTo(3000, 6) } },
  ]);
});

test('what flickers too often is told by no more than 64 dates, and by those that change it most', () => {
  const flashes = Array.from({ length: 100 }, (_, at) => {
    const day = (days: number) => new Date(Date.UTC(2000, 0, 1 + days)).toISOString().slice(0, 10);
    const name = `flash ${at}`.replace(' ', '-');
    const life = `start: ${day(3 * at)} 00:00, end: ${day(3 * at + 1)} 00:00`;
    return [
      thing(name, 'parent: block:year/many\nplace: { point: [5, 0, 0] }', life),
      star(name, `radius: 1, light: { watts: ${at % 10 === 0 ? 1e6 : 1}, kelvin: 3000 }`),
    ];
  });
  const world = yearWith(thing('all', ''), thing('many', IN_ALL), ...flashes.flat());
  const light = lightOf(world, 'many') ?? [];
  expect(light.length).toBeLessThanOrEqual(64);
  expect(light.length).toBeGreaterThan(50);
  for (let at = 0; at < 100; at += 10) {
    expect(lightAt(light, midnight(3 * at))?.watts).toBe(1e6);
    expect(lightAt(light, midnight(3 * at + 2))?.watts ?? 0).toBeLessThanOrEqual(1);
  }
});

const EACH = 'material: plasma\nlook: stars\nseed: 7';

describe('a swarm gives the light of all its members', () => {
  test.for<[count: number, greatest: number, least: number, most: number]>([
    [2, 1, 1, 10],
    [50, 1, 1e-3, 1e4],
    [1000, 1, 1, 1000],
    // Here each halving holds twice as many as the one before, so that all of them give as much.
    [4096, 1, 1, 4096],
    [30000, 1, 1e20, 1e31],
    [30000, 1, 5, 5],
    [30000, 400, 1e20, 1e31],
  ])('%i of them, %i as great as the greatest, from %f to %f W', ([count, greatest, least, most]) => {
    const world = yearWith(
      thing('all', ''),
      thing('crowd', IN_ALL),
      `
part: swarm
of: block:year/crowd
${EACH}
count: ${count}
greatest: ${greatest}
spread: { ball: { radius: 10 } }
each: { light: { watts: { least: ${least}, most: ${most} }, kelvin: { least: 3000, most: 9000 } } }`,
    );
    const swarm = world.parts.find((part): part is Swarm => part.kind === 'swarm') as Swarm;
    const truth = lightOfAll(swarm) ?? { watts: 0, kelvin: 0 };
    const [entry] = lightOf(world, 'crowd') ?? [];
    expect((entry?.light?.watts ?? 0) / truth.watts).toBeCloseTo(1, 7);
    // The cook takes the colours as so many that they lie next to one another.
    expect(Math.abs((entry?.light?.kelvin ?? 0) / truth.kelvin - 1)).toBeLessThan(1 / count);
  });
});

/** Everything that can come and go at once: phases, parts with a life, things with a life, and shares. */
const ALL_SORTS = yearWith(
  thing('all', ''),
  thing('disc', IN_ALL, 'start: 2000-02-01 00:00'),
  `
part: swarm
of: block:year/disc
life: { start: 2000-02-10 00:00, end: 2000-10-01 00:00 }
${EACH}
count: 300
spread: { ball: { radius: 10 } }
each: { light: { watts: { least: 1, most: 20 }, kelvin: { least: 3000, most: 9000 } } }
there: [{ share: 0 }, { date: 2000-05-01 00:00, share: 1 }, { date: 2000-07-01 00:00, share: 0.25 }]`,
  `
part: cloud
of: block:year/disc
material: gas
look: haze
seed: 7
spread: { ball: { radius: 10 } }
light: { watts: 400, kelvin: 2500 }
there: [{ date: 2000-01-15 00:00, share: 1 }, { date: 2000-12-01 00:00, share: 0 }]`,
  thing(
    'sun',
    'parent: block:year/disc\nplace: { point: [5, 0, 0] }',
    'start: 2000-03-01 00:00, end: 2000-11-01 00:00',
  ),
  star(
    'sun',
    'radius: 1',
    'date: 2000-04-01 00:00, takes: 40 days, radius: 1, light: { watts: 900, kelvin: 4000 }',
    'date: 2000-06-01 00:00, takes: 40 days, radius: 1, light: { watts: 5000, kelvin: 9000 }',
    'date: 2000-09-01 00:00, takes: 10 days, radius: 1',
  ),
  thing(
    'dwarf',
    'parent: block:year/sun\nplace: { point: [50, 0, 0] }',
    'start: 2000-03-20 00:00, end: 2000-10-20 00:00',
  ),
  star('dwarf', 'radius: 1, light: { watts: 10, kelvin: 7000 }'),
);

describe('the outside of a thing gives the light of all that lies in it, on every date', () => {
  test.for<[string, () => World]>([
    ...WORLDS.map((name): [string, () => World] => [`world ${name}`, () => tinyWorld(name)]),
    ['the world with every sort of light', () => ALL_SORTS],
  ])('%s', ([, worldOf]) => {
    const world = worldOf();
    const block = blockOf(world);
    let [compared, dark] = [0, 0];
    for (const { id, life } of world.things) {
      const { light } = outsideOf(block, id);
      const isOwn = (date: ExactDate) => ballAt(world, id, date)?.light;
      for (const date of datesFor(world, id, light, life.start.date)) {
        const truth = lightWithin(world, id, date);
        const told = light ? lightAt(light, date) : isOwn(date);
        const words = `${id} on day ${date.day} and ${date.nanoseconds} ns`;
        if (!truth) {
          expect(told?.watts ?? 0, words).toBe(0);
          dark += 1;
          continue;
        }
        const off = Math.abs((told?.watts ?? 0) - truth.watts);
        expect(off, words).toBeLessThan(0.001 * truth.watts + HAIR);
        // In the last instant of a light, what is rounded off counts for more than all that is left of it.
        if (truth.watts < HAIR) continue;
        expect(Math.abs((told?.kelvin ?? 0) / truth.kelvin - 1), words).toBeLessThan(0.0021);
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(50);
    expect(dark).toBeGreaterThan(20);
  });
});

/** What is rounded off, in watts. */
const HAIR = 1e-9;

/** Dates at random, each entry of a light and the instant before it, and the start of the thing. */
function datesFor(
  { release }: World,
  id: Id,
  light: readonly LightFrom[] = [],
  start: ExactDate,
): ExactDate[] {
  const wholes = randomWholes(BigInt(id.length));
  const anywhere = Array.from({ length: 40 }, () => {
    return { day: wholes(start.day, release.present.day + 1), nanoseconds: wholes(0, 86_400) * 1e9 };
  });
  const atThem = light.flatMap(({ from }) => [from, justBefore(from)]);
  return [start, ...anywhere, ...atThem];
}

function justBefore({ day, nanoseconds }: ExactDate): ExactDate {
  if (nanoseconds > 0) return { day, nanoseconds: nanoseconds - 1 };
  return { day: day - 1, nanoseconds: 86_400e9 - 1 };
}
