import { expect, test } from 'vitest';
import { planOf } from '../../engine/brain/plan.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { blockOf, knownIn, NOTHING_HELD, withAll } from './known.ts';
import { WINDOW } from './views.ts';

/*
 * One plan, worked out by hand from the recipes and the design. It is the first view of tiny world one, seen from further
 * away and by night: the planet at the present, from over 30 degrees north and 12 east, 40,000 km wide. There it has not
 * quite become a globe yet, and the sun lies behind it.
 */

const world = tinyWorld('one');
const known = knownIn(blockOf(world));
const { firstView, present } = world.release;
const plan = planOf(known, { ...firstView, date: present, width: 4e7 }, WINDOW);

const [sin, cos] = [Math.sin, Math.cos].map((of) => (degrees: number) => of((degrees * Math.PI) / 180)) as [
  (degrees: number) => number,
  (degrees: number) => number,
];

/** 6,371 km of 40,000. */
const RADIUS = 0.159275;

/** The picture takes in 45 degrees from its lower edge to its upper one: twice the tangent of half of that. */
const DEEP = 2 * (Math.SQRT2 - 1);

const near = (number: number) => expect.closeTo(number, 6);

test('the ground is in front, and the eye stands over the place that the view names', () => {
  // The ground comes in front at 45 radii, which is a width of 286,695 km.
  const from = { from: [12, 30], turned: 0, tilt: 0, perspective: near(DEEP) };
  expect(plan.eye).toEqual({ frame: 'ground', ground: 'block:one/home', ...from });
  // The middle of the picture is that place, so the middle of the planet lies one radius further away.
  const at = [0, 0, near(-RADIUS)];
  expect(plan.chosen).toEqual({ thing: 'block:one/home', state: 'there', about: 'block:one/home', at });
  expect(plan.centre).toEqual({ thing: 'block:one/home', stage: 'surface' });
});

test('the planet is a globe, and only the end of its crossing is still to come', () => {
  // The crossing takes three halvings of the width, from 45 radii on. 286,695 km halved 2.84 times is 40,000 km.
  expect(plan.crossings).toEqual([{ into: 'block:one/home', gone: near(Math.log2(286_695 / 40_000) / 3) }]);
  const [globe, ...others] = plan.globes;
  expect(others).toEqual([]);
  expect(globe).toMatchObject({ of: 'block:one/home', at: [0, 0, near(-RADIUS)], radius: near(RADIUS) });
  // Longitude 0 on the equator lies 12 degrees to the left of the middle, and 30 below it. The pole is over the top.
  expect(globe?.axes).toEqual([
    [near(-sin(12)), near(-sin(30) * cos(12)), near(cos(30) * cos(12))],
    [near(cos(12)), near(-sin(30) * sin(12)), near(cos(30) * sin(12))],
    [near(0), near(cos(30)), near(sin(30))],
  ]);
});

test('its map is read from the coarsest tiles, and the face behind it is left out', () => {
  const [{ layers } = { layers: [] }] = plan.globes;
  // The land lies on two plates and the ice on none. Nobody has asked for the borders.
  const carried = layers.map(({ layer, plate, look, material, state }) => {
    return [layer, plate, look, material, state];
  });
  expect(carried).toEqual([
    ['land', 'north', 'land', 'rock', undefined],
    ['land', 'south', 'land', 'rock', undefined],
    ['ice', undefined, 'ice', 'water', 'frozen'],
  ]);
  for (const { level, halved, stretched, axes, tiles } of layers) {
    // A quarter of the way round is 256 pixels of a tile, and 180 of the picture. So level 0 is fine enough.
    expect([level, halved]).toEqual([0, 0]);
    expect(stretched).toBeCloseTo(((Math.PI / 2) * RADIUS * 720) / 256, 6);
    // Since the year 2000 both plates have turned by 0.
    expect(axes).toEqual(plan.globes[0]?.axes);
    // The middle of face 2 lies at longitude 180, and no part of that face is seen from here.
    expect(tiles.map(({ tile }) => tile.face).sort()).toEqual([0, 1, 3, 4, 5]);
  }
});

test('the town stands on it as a mark, and behind it are the sun and the moon', () => {
  const seen = plan.things.map(({ thing, drawn }) => [thing, drawn]);
  expect(seen).toEqual([
    ['block:one/all', 'contents'],
    ['block:one/galaxy', 'contents'],
    ['block:one/system', 'contents'],
    ['block:one/sun', 'ball'],
    ['block:one/home', 'globe'],
    ['block:one/town', 'mark'],
    ['block:one/moon', 'ball'],
  ]);
  // The town lies 0.48 degrees further east and 11.89 further north than the middle. It is 37 m high, and in a picture as
  // wide as this nothing has risen to its own height yet.
  const { at } = plan.things.find(({ thing }) => thing === 'block:one/town') ?? {};
  const far = 0.48;
  const [north, level] = [sin(41.89), cos(41.89)];
  expect(at).toEqual([
    near(RADIUS * level * sin(far)),
    near(RADIUS * (north * cos(30) - level * cos(far) * sin(30))),
    near(RADIUS * (north * sin(30) + level * cos(far) * cos(30)) - RADIUS),
  ]);
  // The moon goes round 384,400 km away, which is 9.61 widths. Its circle leads through the picture behind the planet.
  const [orbit, ...others] = plan.orbits;
  expect(others).toEqual([]);
  expect(orbit?.of).toBe('block:one/moon');
  expect(Math.hypot(...(orbit?.out ?? []))).toBeCloseTo(9.61, 9);
  // It stands over 170.4 degrees east and 18.3 south, on the far side of the planet. The picture is 8.5 times as wide there.
  const [right = 0, up = 0, toward = 0] = orbit?.at ?? [];
  const wider = 1 - DEEP * toward;
  expect(wider).toBeCloseTo(8.468, 3);
  expect([right / wider, up / wider]).toEqual([expect.closeTo(0.397, 3), expect.closeTo(0.192, 3)]);
});

test('the sun lights it, from 3,740 widths away', () => {
  const [sun, ...others] = plan.lamps;
  expect(others).toEqual([]);
  // It is 695,700 km in radius, and the planet goes round it at 149,600,000 km.
  expect(sun).toMatchObject({ thing: 'block:one/sun', watts: 3.8e26, kelvin: 5800, radius: near(17.3925) });
  const [right, up, toward] = sun?.at ?? [0, 0, 0];
  expect(Math.hypot(right, up, toward + RADIUS)).toBeCloseTo(3740, 6);
  // It is midnight at longitude 0, so the sun stands over 180 degrees east, and 23.1 south. From behind the planet it shows
  // to the upper right, 8 pixels across.
  const wider = 1 - DEEP * toward;
  expect([right / wider, up / wider]).toEqual([expect.closeTo(0.237, 3), expect.closeTo(0.135, 3)]);
  expect(((2 * 17.3925) / wider) * 720).toBeCloseTo(8.3, 1);
  expect(plan.shadows).toEqual([]);
});

test('two answers one after the other bring all of it, from nothing but the root', () => {
  const block = blockOf(world);
  const sorts: string[][] = [];
  for (let held = NOTHING_HELD; ; ) {
    const { needs } = planOf(knownIn(block, held), firstView, WINDOW);
    if (needs.length === 0) break;
    sorts.push([...new Set(needs.map((need) => Object.keys(need)[0] ?? ''))].sort());
    held = withAll(held, needs);
  }
  // The root of the release, which is always held, speaks of the thing of the first view. So its page is asked for at
  // once: with what lies in everything on the way, with the lights that stand in the sky one by one, and with what the
  // directory says of the five faces. It names the climate of the planet as well, and the land there lies open.
  expect(sorts).toEqual([['catalogue', 'climate', 'directory', 'outsides'], ['tile']]);
});
