import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { Phase } from '../../contract/parts.ts';
import { calendarOf } from '../../contract/time/calendar.ts';
import type { World } from '../../contract/world.ts';
import { type Block, blockOf } from '../../cook/block.ts';
import { topOf } from '../../cook/cover/areas.ts';
import { claimsFor } from '../../cook/cover/claims.ts';
import { wholeOf } from '../../cook/cover/promises.ts';
import { mapsToCut } from '../../cook/map/sheets.ts';
import { datesInWords, widthsInWords } from '../../cook/words.ts';
import { cover } from '../oracles/cover.ts';
import { type TinyWorld, tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { smallWorld } from './cooked.ts';

/** What the index of cover says of a thing, in words. */
function saidOf(world: World, id: Id): string[] {
  const block = blockOf(world);
  const { value: calendar } = calendarOf(block.release.calendar);
  if (!calendar) throw new Error('This world names no calendar that we have.');
  return claimsFor(block, id).map(({ dates, widths, shows }) => {
    return `${shows} ${datesInWords(dates, calendar)}, ${widthsInWords(widths)}`;
  });
}

/*
 * Each width here was worked out by hand. A ball fills the picture down to its radius, and is a mark from 45 radii of
 * its largest up. Where the picture is not about it, its edge may be out of sight below 1.2836 radii. What lies elsewhere is
 * in the picture from every side from 2.1648 times its distance on: twice, over the cosine of 22.5 degrees. A pixel at level 3 is a quarter of the way round, shared out over 8 tiles of 256 pixels. A picture is
 * 720 pixels high, and may enlarge the finest level up to 4 times: for `home` that is 4,887 m, times 720, by 4.
 */
const BY_HAND: Readonly<Record<TinyWorld, Readonly<Record<string, readonly string[]>>>> = {
  one: {
    // Galaxies lie all round its middle, from the date on which the first of them are there.
    'block:one/all': [
      'not made yet from -13800000000-07-02 00:00:00 until -13500000000-07-02 00:00:00, where the view is 1.6e-35 m wide or more',
      'picture from -13500000000-07-02 00:00:00 until 2027-01-01 00:00:00.000000001, where the view is 1.6e-35 m wide or more',
    ],
    // The sun lies in its middle, so what the sun shows is in its picture too. The sun shrinks over 15 million years,
    // and the larger of its two sizes counts until that is done. The stars of its catalogue begin to count two million
    // years ago. From then on they stand all round whoever is in its middle, at every width.
    'block:one/system': [
      'not made yet from -4568000000-07-02 00:00:00 until -4567000000-07-02 00:00:00, where the view is from 1.6e-35 m to 3.504e13 m wide',
      'not made yet from -4567000000-07-02 00:00:00 until -4515000000-07-02 00:00:00, where the view is from 1.6e-35 m to 1,412,000 km wide',
      'picture from -4567000000-07-02 00:00:00 until -4515000000-07-02 00:00:00, where the view is from 1,412,000 km to 3.504e13 m wide',
      'not made yet from -4515000000-07-02 00:00:00 until -2000000-07-02 00:00:00, where the view is from 1.6e-35 m to 893,000 km wide',
      'picture from -4515000000-07-02 00:00:00 until -2000000-07-02 00:00:00, where the view is from 893,000 km to 3.504e13 m wide',
      'picture from -2000000-07-02 00:00:00 until 2027-01-01 00:00:00.000000001, where the view is from 1.6e-35 m to 3.504e13 m wide',
    ],
    // It grows with the fall of the striker, and has a map from 400 million years ago on.
    'block:one/home': [
      'not made yet from -4540000000-07-02 00:00:00 until -4510000000-03-09 06:00:00, where the view is from 1.6e-35 m to 6,100 km wide',
      'picture from -4540000000-07-02 00:00:00 until -4510000000-03-09 06:00:00, where the view is from 6,100 km to 286,700 km wide',
      'not made yet from -4510000000-03-09 06:00:00 until -400000000-07-02 00:00:00, where the view is from 1.6e-35 m to 6,371 km wide',
      'picture from -4510000000-03-09 06:00:00 until -400000000-07-02 00:00:00, where the view is from 6,371 km to 286,700 km wide',
      'not made yet from -400000000-07-02 00:00:00 until 2027-01-01 00:00:00.000000001, where the view is from 1.6e-35 m to 879.6 km wide',
      'picture from -400000000-07-02 00:00:00 until 2027-01-01 00:00:00.000000001, where the view is from 879.6 km to 286,700 km wide',
    ],
    // It lies on the ground of `home`, and its picture is of that ground for as long as it is there.
    'block:one/town': [
      'not made yet from -0752-07-02 00:00:00 until 2027-01-01 00:00:00.000000001, where the view is from 1.6e-35 m to 879.6 km wide',
      'picture from -0752-07-02 00:00:00 until 2027-01-01 00:00:00.000000001, where the view is from 879.6 km to 286,700 km wide',
    ],
  },
  two: {
    // Its one galaxy goes outward with it, by a share that is 0.25495 long. So it comes to 3.059e20 m from the middle.
    'block:two/παν': [
      'not made yet from -9000000000-07-02 00:00:00 until -8200000000-07-02 00:00:00, where the view is 1e-21 m wide or more',
      'not made yet from -8200000000-07-02 00:00:00 until 1066-10-14 09:00:00.000000001, where the view is from 1e-21 m to 6.623e20 m wide',
      'picture from -8200000000-07-02 00:00:00 until 1066-10-14 09:00:00.000000001, where the view is 6.623e20 m wide or more',
    ],
    // Its recipe says that nothing is between its two suns. The nearer edge of the nearer one comes as close as 2.425e9 m to
    // its middle, and goes out to 7.915e9 m. A corner may come to it from a width of two thirds of the first on, and from
    // 2.1648 times the second on it is in the picture from every side and at every date.
    'block:two/δίδυμοι': [
      'nothing from -3100000000-07-02 00:00:00 until -3099000000-07-02 00:00:00, where the view is from 1e-21 m to 2.88e13 m wide',
      'nothing from -3099000000-07-02 00:00:00 until 1066-10-14 09:00:00.000000001, where the view is from 1e-21 m to 1,617,000 km wide',
      'not made yet from -3099000000-07-02 00:00:00 until 1066-10-14 09:00:00.000000001, where the view is from 1,617,000 km to 1.713e10 m wide',
      'picture from -3099000000-07-02 00:00:00 until 1066-10-14 09:00:00.000000001, where the view is from 1.713e10 m to 2.88e13 m wide',
    ],
    // It shrinks from the middle of 1050 on, for three years and a half.
    'block:two/하나': [
      'not made yet from 0988-08-01 12:00:00 until 1053-12-31 20:22:12, where the view is from 1e-21 m to 1,400 km wide',
      'picture from 0988-08-01 12:00:00 until 1053-12-31 20:22:12, where the view is from 1,400 km to 63,000 km wide',
      'not made yet from 1053-12-31 20:22:12 until 1066-10-14 09:00:00.000000001, where the view is from 1e-21 m to 1,350 km wide',
      'picture from 1053-12-31 20:22:12 until 1066-10-14 09:00:00.000000001, where the view is from 1,350 km to 63,000 km wide',
    ],
    // Its ball goes a year before the thing itself does, and nothing else is known to be in it.
    'block:two/месяц': [
      'not made yet from -2400000000-07-02 00:00:00 until -61000001-07-02 12:00:00, where the view is from 1e-21 m to 840 km wide',
      'picture from -2400000000-07-02 00:00:00 until -61000001-07-02 12:00:00, where the view is from 840 km to 37,800 km wide',
      'not made yet from -61000001-07-02 12:00:00 until -61000000-07-02 00:00:00, where the view is from 1e-21 m to 37,800 km wide',
    ],
    // It is gone before the present, and says nothing of the dates after its end.
    'block:two/เมือง': [
      'not made yet from 0650-07-02 12:00:00 until 1021-02-13 12:00:00, where the view is from 1e-21 m to 1,278 km wide',
      'picture from 0650-07-02 12:00:00 until 1021-02-13 12:00:00, where the view is from 1,278 km to 416,700 km wide',
    ],
  },
};

describe.each(WORLDS)('world %s', (name) => {
  test.each(Object.entries(BY_HAND[name]))(
    'what the zoom shows of %s is what was worked out by hand',
    (id, said) => {
      expect(saidOf(tinyWorld(name), id as Id)).toEqual(said);
    },
  );

  test('every date and every width of each thing is spoken of once', () => {
    const block = blockOf(tinyWorld(name));
    for (const id of block.things) {
      const claims = claimsFor(block, id).map((claim) => ({
        ...claim,
        widths: withEnd(block, claim.widths),
      }));
      const whole = wholeOf(block, id);
      const squares = cover({ ...whole, widths: withEnd(block, whole.widths) }, claims);
      expect(new Set(squares.map(({ by }) => by.length)), id).toEqual(new Set([1]));
    }
  });
});

describe('what lies in the middle of a ball', () => {
  const world = smallWorld();
  const [space, globe, tower] = world.things;
  const [ball] = world.parts;
  if (!space || !globe || !tower || ball?.kind !== 'body')
    throw new Error('The small world has all of these.');
  const { place: _, ...unplaced } = tower;

  test('shows that ball where it is none itself, and adds nothing to it', () => {
    const other = { ...world, things: [space, globe, unplaced] };
    for (const { id } of [globe, tower]) expect(saidOf(other, id)).toEqual(saidOf(world, id));
  });

  test('shows it as well where that never has a ground', () => {
    const withSurface = (surface: Phase['surface']): World => {
      const parts = [{ ...ball, phases: ball.phases.map((phase) => ({ ...phase, surface })) }];
      return { ...world, things: [space, globe, unplaced], parts };
    };
    for (const { id } of [globe, tower]) {
      expect(saidOf(withSurface('not stable'), id)).toEqual(saidOf(withSurface('stable'), id));
    }
  });

  test('is hidden by the ball for as long as that is there', () => {
    // The globe is a ball while the tower stands, and has no map. In its middle lies another, a tenth as large, and
    // no picture is about that one.
    const { start, end } = tower.life;
    const [phase] = ball.phases;
    const core = { ...unplaced, id: 'block:small/core', life: globe.life };
    const parts = [
      { ...ball, life: { ...globe.life, end }, phases: [{ ...phase, date: start }] },
      { ...ball, of: core.id, phases: [{ ...phase, radius: 1e5 }] },
    ] as World['parts'];
    expect(saidOf({ ...world, things: [...world.things, core], parts }, globe.id)).toEqual([
      'not made yet from 1100-07-02 12:00:00 until 1500-07-02 12:00:00, where the view is from 1e-10 m to 128.4 km wide',
      'picture from 1100-07-02 12:00:00 until 1500-07-02 12:00:00, where the view is from 128.4 km to 45,000 km wide',
      'not made yet from 1500-07-02 12:00:00 until 1900-07-02 12:00:00, where the view is from 1e-10 m to 1,000 km wide',
      'picture from 1500-07-02 12:00:00 until 1900-07-02 12:00:00, where the view is from 1,000 km to 45,000 km wide',
      'not made yet from 1900-07-02 12:00:00 until 2000-12-31 12:00:00.000000001, where the view is from 1e-10 m to 128.4 km wide',
      'picture from 1900-07-02 12:00:00 until 2000-12-31 12:00:00.000000001, where the view is from 128.4 km to 45,000 km wide',
    ]);
  });
});

describe('where nobody has made a picture', () => {
  const EMPTY = { 'life: { start: 1000 }': 'life: { start: 1000 }\nmaterial: nothing' };
  const [space, globe] = smallWorld().things;
  const [ball, map] = smallWorld().parts;
  if (!space || !globe || ball?.kind !== 'body' || map?.kind !== 'map on a globe')
    throw new Error('The small world has all of these.');
  const day = (day: number, nanoseconds = 0) => {
    return { date: { day, nanoseconds }, doubt: { days: 0, nanoseconds: 0 } };
  };

  // The globe is 3,000,000 km from the middle of the space that it lies in, and its near edge 1,000 km closer. A corner may
  // come to that edge from two thirds of this on. The globe is a mark by then, and is in from every side at 2.1648 times as
  // far as its middle.
  const NEAR = '1,999,000 km';
  const IN_IT = '6,494,000 km';

  test('only a recipe can say that nothing is there', () => {
    const [before, after] = [
      'from 1000-07-02 12:00:00 until 1100-07-02 12:00:00',
      'from 1100-07-02 12:00:00 until 2000-12-31 12:00:00.000000001',
    ];
    const picture = `picture ${after}, where the view is ${IN_IT} wide or more`;
    expect(saidOf(smallWorld(), space.id)).toEqual([
      `not made yet ${before}, where the view is 1e-10 m wide or more`,
      `not made yet ${after}, where the view is from 1e-10 m to ${IN_IT} wide`,
      picture,
    ]);
    expect(saidOf(smallWorld(EMPTY), space.id)).toEqual([
      `nothing ${before}, where the view is 1e-10 m wide or more`,
      `nothing ${after}, where the view is from 1e-10 m to ${NEAR} wide`,
      `not made yet ${after}, where the view is from ${NEAR} to ${IN_IT} wide`,
      picture,
    ]);
    // It says so of itself alone, and not of what lies in it.
    expect(saidOf(smallWorld(EMPTY), globe.id)).toEqual(saidOf(smallWorld(), globe.id));
  });

  test('something is there for as long as anything lies in the middle', () => {
    const world = smallWorld(EMPTY);
    const { place: _, ...unplaced } = globe;
    const life = { start: day(-200_000), end: day(-100_000) };
    const heart = { ...unplaced, id: 'block:small/heart', life };
    const [near, further, all] = [`1e-10 m to ${NEAR}`, `${NEAR} to ${IN_IT}`, `1e-10 m to ${IN_IT}`];
    expect(saidOf({ ...world, things: [...world.things, heart] }, space.id).slice(1, -1)).toEqual([
      `nothing from 1100-07-02 12:00:00 until 1452-06-02 00:00:00, where the view is from ${near} wide`,
      `not made yet from 1100-07-02 12:00:00 until 1452-06-02 00:00:00, where the view is from ${further} wide`,
      `not made yet from 1452-06-02 00:00:00 until 1726-03-18 00:00:00, where the view is from ${all} wide`,
      `nothing from 1726-03-18 00:00:00 until 2000-12-31 12:00:00.000000001, where the view is from ${near} wide`,
      `not made yet from 1726-03-18 00:00:00 until 2000-12-31 12:00:00.000000001, where the view is from ${further} wide`,
    ]);
    const hollow = { ...heart, material: 'nothing' };
    expect(saidOf({ ...world, things: [...world.things, hollow] }, space.id)).toEqual(
      saidOf(world, space.id),
    );
  });

  test('a ball is never empty, whatever its thing is said to be made of', () => {
    const world = smallWorld({ 'life: { start: 1100 }': 'life: { start: 1100 }\nmaterial: nothing' });
    const short = { ...ball, life: { start: globe.life.start, end: day(-100_000) } };
    expect(saidOf({ ...world, parts: [short] }, globe.id)).toEqual([
      'not made yet from 1100-07-02 12:00:00 until 1726-03-18 00:00:00, where the view is from 1e-10 m to 1,000 km wide',
      'picture from 1100-07-02 12:00:00 until 1726-03-18 00:00:00, where the view is from 1,000 km to 45,000 km wide',
      'nothing from 1726-03-18 00:00:00 until 2000-12-31 12:00:00.000000001, where the view is from 1e-10 m to 45,000 km wide',
    ]);
  });

  test('a gap of one nanosecond between two maps of one ground is told as "not made yet"', () => {
    const before = { ...map, name: 'before', life: { start: globe.life.start, end: day(-100_000) } };
    const after = { ...map, name: 'after', life: { start: day(-100_000, 1) } };
    const said = saidOf({ ...smallWorld(), parts: [ball, before, after] }, globe.id);
    expect(said.filter((words) => words.includes('one nanosecond'))).toEqual([
      'not made yet for the one nanosecond that begins on 1726-03-18 00:00:00, where the view is from 1e-10 m to 1,000 km wide',
      'picture for the one nanosecond that begins on 1726-03-18 00:00:00, where the view is from 1,000 km to 45,000 km wide',
    ]);
    expect(said.filter((words) => words.startsWith('nothing'))).toEqual([]);
  });
});

test('a cloud counts for the widths at which a thing is shown, and not for how finely the ground that comes out of it is cut', () => {
  const world = smallWorld({
    '[{ radius: 1e6, look: sea, material: water }]': `
  - { radius: 1e9, look: cloud, material: gas, surface: not stable }
  - { date: 1300, takes: 100 years, radius: 1e6, look: sea, material: water }`,
    'detail: 200': 'detail: 200\nlife: { start: 1300 }',
  });
  const [map] = mapsToCut(blockOf(world));
  expect(map?.finest).toBe(5);
  // The widths of the map are those of level 5 with 191.7 m a pixel, times 720, by 4. In the cloud a pixel is 1,000 times as large.
  expect(saidOf(world, 'block:small/globe')).toEqual([
    'not made yet from 1100-07-02 12:00:00 until 1300-07-02 12:00:00, where the view is from 1e-10 m to 1,000,000 km wide',
    'picture from 1100-07-02 12:00:00 until 1300-07-02 12:00:00, where the view is from 1,000,000 km to 4.5e10 m wide',
    'not made yet from 1300-07-02 12:00:00 until 1400-07-02 18:00:00, where the view is from 1e-10 m to 34,510 km wide',
    'picture from 1300-07-02 12:00:00 until 1400-07-02 18:00:00, where the view is from 34,510 km to 4.5e10 m wide',
    'not made yet from 1400-07-02 18:00:00 until 2000-12-31 12:00:00.000000001, where the view is from 1e-10 m to 34.51 km wide',
    'picture from 1400-07-02 18:00:00 until 2000-12-31 12:00:00.000000001, where the view is from 34.51 km to 4.5e10 m wide',
  ]);
});

test('what has no size is a mark in the picture of what it lies in, once all of that fits in', () => {
  const world = smallWorld();
  const [, globe] = world.things;
  if (!globe) throw new Error('The small world has a globe.');
  const probe = { ...globe, id: 'block:small/probe', place: { point: [0, 1e9, 0] as const } };
  const { place: _, ...unplaced } = globe;
  const crumb = { ...unplaced, id: 'block:small/crumb', parent: probe.id };
  const other = { ...world, things: [...world.things, probe, crumb] };
  // The globe reaches farthest: it lies 3,000,000 km from the middle, and is 1,000 km more to its far side.
  for (const { id } of [probe, crumb]) {
    expect(saidOf(other, id)).toEqual([
      'not made yet from 1100-07-02 12:00:00 until 2000-12-31 12:00:00.000000001, where the view is from 1e-10 m to 6,497,000 km wide',
    ]);
  }
});

describe('what lies beside something in space shows in the picture of it', () => {
  const ALWAYS = 'from 1100-07-02 12:00:00 until 2000-12-31 12:00:00.000000001';
  const world = smallWorld();
  const [space, globe] = world.things;
  const [ball] = world.parts;
  if (!space || !globe || ball?.kind !== 'body') throw new Error('The small world has all of these.');
  const at = (name: string, parent: Id, far: number) => {
    return { ...globe, id: `block:small/${name}`, parent, place: { point: [0, far, 0] as const } };
  };

  test.each([
    // The globe is 1,000 km from its middle to its edge. Its map serves down to a width of 34.51 km.
    ['low over a globe, down to where its near edge may be out of the picture', 1.2e6, '433 km', '2,598 km'],
    ['high over a globe, down to the same', 4e6, '6,494 km', '8,659 km'],
  ])('%s', (_, far, from, to) => {
    const craft = at('craft', globe.id, far);
    const said = saidOf({ ...world, things: [...world.things, craft] }, craft.id);
    expect(said).toEqual([
      `not made yet ${ALWAYS}, where the view is from 1e-10 m to ${from} wide`,
      `picture ${ALWAYS}, where the view is from ${from} to ${to} wide`,
    ]);
  });

  test('a ball that grows counts with its smaller size until that is done', () => {
    const phases = `
  - { radius: 1e6, look: sea, material: water }
  - { date: 1300, takes: 100 years, radius: 2e6, look: sea, material: water }`;
    const growing = smallWorld({ '[{ radius: 1e6, look: sea, material: water }]': phases });
    const craft = at('craft', globe.id, 3e6);
    const said = saidOf({ ...growing, things: [...growing.things, craft] }, craft.id);
    expect(said.filter((words) => words.startsWith('picture'))).toEqual([
      'picture from 1100-07-02 12:00:00 until 1400-07-02 18:00:00, where the view is from 4,330 km to 6,494 km wide',
      'picture from 1400-07-02 18:00:00 until 2000-12-31 12:00:00.000000001, where the view is from 2,165 km to 6,494 km wide',
    ]);
  });

  test('a ball that lies beside it in the same space, on whichever side', () => {
    const [probe, rock] = [at('probe', space.id, 1e9), at('rock', space.id, 1e8)];
    const { place: _, ...unplaced } = globe;
    const crumb = { ...unplaced, id: 'block:small/crumb', parent: probe.id };
    const other = {
      ...world,
      things: [...world.things, probe, rock, crumb],
      parts: [...world.parts, { ...ball, of: rock.id }],
    };
    // The two are 1,100,000 km from each other at the most, and the rock is only a mark from so far off.
    for (const { id } of [probe, crumb]) {
      expect(saidOf(other, id)).toEqual([
        `not made yet ${ALWAYS}, where the view is from 1e-10 m to 2,381,000 km wide`,
        `picture ${ALWAYS}, where the view is from 2,381,000 km to 6,497,000 km wide`,
      ]);
    }
  });
});

/** The oracle knows no widths without an end. The top of the ruler stands for that. */
function withEnd({ release }: Block, widths: Parameters<typeof topOf>[0]): [number, number] {
  return [widths.from, Math.min(topOf(widths), release.ruler.largest)];
}
