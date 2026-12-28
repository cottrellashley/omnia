import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { faultsOnWay, openedIn } from '../../contract/opened.ts';
import type { Outside } from '../../contract/outside.ts';
import type { Fault } from '../../contract/reading.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { dateIn, inOne } from '../oracles/time.ts';
import { filesOf, tinyWorld, WORLDS, worldIn } from '../worlds/worlds.ts';

describe.for(WORLDS)('tiny world %s', (name) => {
  const world = tinyWorld(name);
  const { release, journeys } = world;
  const { firstView, start, present, ruler } = release;

  test('every view that a recipe gives opens as it is', () => {
    const stops = journeys.flatMap(({ stops }) => stops.map(({ view }) => view));
    for (const view of [firstView, ...stops]) {
      expect(openedIn(view, release)).toEqual({ value: view });
      expect(faultsOnWay(view, wayTo(world, view.chosen))).toEqual([]);
    }
  });

  test('a view opens at the very ends of the ruler and of the time of its release, and at nothing past them', () => {
    const faultsAt = (rest: Partial<View>) => openedIn({ ...firstView, ...rest }, release).faults;
    expect(faultsAt({ width: ruler.smallest })).toBeUndefined();
    expect(faultsAt({ width: ruler.largest })).toBeUndefined();
    expect(faultsAt({ date: start })).toBeUndefined();
    expect(faultsAt({ date: present })).toBeUndefined();

    const [width, date] = [[{ path: ['width'] }], [{ path: ['date'] }]];
    expect(faultsAt({ width: ruler.smallest * (1 - 2 ** -53) })).toMatchObject(width);
    expect(faultsAt({ width: ruler.largest * (1 + 2 ** -52) })).toMatchObject(width);
    expect(faultsAt({ date: dateIn(inOne(start) - 1n) })).toMatchObject(date);
    expect(faultsAt({ date: dateIn(inOne(present) + 1n) })).toMatchObject(date);
  });

  test('a view that was made in another release opens in this one, and names it from then on', () => {
    expect(openedIn({ ...firstView, release: 'last year' }, release)).toEqual({ value: firstView });
  });
});

const ONE = tinyWorld('one');
const FIRST = ONE.release.firstView;

const OFF_THE_RULER =
  'This width lies off the ruler, which runs from 1.6e-35 to 8.8e+26 metres. Give one on it.';
const OUTSIDE =
  'This date lies outside the release, which runs from -13800000000-07-02 00:00:00 to 2027-01-01 00:00:00. Give one within it.';

/** The last day that a number can hold. Most of what is done with such a date stops with an error. */
const NEVER = { day: Number.MAX_SAFE_INTEGER, nanoseconds: 0 };

/** The first view, but on a place that is carried by a plate. */
const riding = (plate: string, on = { day: 0, nanoseconds: 0 }): Partial<View> => {
  return { pin: { follows: 'place', rides: { plate, on } } };
};

test.for([
  ['wider than all there is', { width: 1e300 }, ['width'], OFF_THE_RULER],
  ['after the end of time', { date: NEVER }, ['date'], OUTSIDE],
  [
    'with a click that was made nowhere',
    { away: { since: 1e300, by: [0, 0, 0], turned: 0 } },
    ['away', 'since'],
    OFF_THE_RULER,
  ],
  [
    'on a place that lay there after the end of time',
    riding('north', NEVER),
    ['pin', 'rides', 'on'],
    OUTSIDE,
  ],
] as [what: string, rest: Partial<View>, path: Fault['path'], said: string][])(
  'a view %s does not open',
  ([, rest, path, said]) => {
    expect(openedIn({ ...FIRST, ...rest }, ONE.release)).toEqual({ faults: [{ path, said }] });
  },
);

test.for([
  [
    'of a thing that is not in the release',
    { chosen: 'block:one/nowhere' },
    ['chosen'],
    'This release holds no "block:one/nowhere". Correct the id, or choose another thing.',
  ],
  [
    'on a place where there is no ground',
    { chosen: 'block:one/galaxy', pin: { follows: 'place' } },
    ['pin', 'follows'],
    '"block:one/galaxy" has no ground, so the pin can follow no place on it. Let it follow the body.',
  ],
  [
    'on a place that rides a plate of no map',
    riding('west'),
    ['pin', 'rides', 'plate'],
    'No map of "block:one/home" has a plate "west". Correct the name, or let the place ride none.',
  ],
  [
    'of a town on such a plate',
    { chosen: 'block:one/town', ...riding('west') },
    ['pin', 'rides', 'plate'],
    'No map of "block:one/home" has a plate "west". Correct the name, or let the place ride none.',
  ],
] as [what: string, rest: Partial<View>, path: Fault['path'], said: string][])(
  'the way to its thing shows what is wrong with a view %s',
  ([, rest, path, said]) => {
    const view = { ...FIRST, ...rest };
    expect(faultsOnWay(view, wayTo(ONE, view.chosen))).toEqual([{ path, said }]);
  },
);

test('a place can ride a plate or none, and lie on the ground of whatever is a ball, the root of the tree as well', () => {
  const onPlace = (chosen: Id, rest: Partial<View> = { pin: { follows: 'place' } }) => ({
    ...FIRST,
    chosen,
    ...rest,
  });
  for (const view of [
    onPlace('block:one/sun'),
    onPlace('block:one/town'),
    onPlace('block:one/town', riding('south')),
  ]) {
    expect(faultsOnWay(view, wayTo(ONE, view.chosen))).toEqual([]);
  }

  const galaxy = onPlace('block:two/銀河');
  const [bare, ball] = [filesOf('two'), [...filesOf('two'), { path: 'ball.yaml', text: ROOT_AS_BALL }]];
  expect(faultsOnWay(galaxy, wayTo(worldIn(bare), galaxy.chosen))).toMatchObject([
    { path: ['pin', 'follows'] },
  ]);
  expect(faultsOnWay(galaxy, wayTo(worldIn(ball), galaxy.chosen))).toEqual([]);
});

const ROOT_AS_BALL = `
part: body
of: block:two/παν
phases: [{ radius: 1e20, look: rock, material: rock }]
evidence: [{ source: block:two/made-up, sure: made up }]
`;

/** The outside of each thing on the way to another, from the root of the tree on. It is empty where there is no such thing. */
function wayTo(world: World, id: Id): Outside[] {
  const thing = world.things.find((thing) => thing.id === id);
  if (!thing) return [];
  const parts = world.parts.filter(({ of }) => of === id);
  const outside: Outside = {
    ...thing,
    phases: parts.flatMap((part) => (part.kind === 'body' ? part.phases : [])),
    maps: parts.flatMap((part) => (part.kind === 'map on a globe' ? part : [])),
  };
  return [...(thing.parent === undefined ? [] : wayTo(world, thing.parent)), outside];
}
