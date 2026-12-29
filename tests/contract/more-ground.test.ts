import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { type RecipeFile, readWorld, type World } from '../../contract/world.ts';

/*
 * The ground of a city is told in several recipes. Read together, they are one ground: the same one that a single recipe
 * tells which holds all of it.
 */

const GOOD = readFileSync(new URL('./good.yaml', import.meta.url), 'utf8');
/** The good world, in which the ground of the town is told anew. */
const WITHOUT = GOOD.split('\n---\n')
  .filter((recipe) => !/^part: ground$/m.test(recipe))
  .join('\n---\n');

const EVIDENCE = [{ source: 'block:good/source', sure: 'made up' }];
const STYLES = [{ name: 'hut', walls: 'planks', roof: { shape: 'gabled', look: 'thatch' } }];
/** A style that a further recipe brings for a building like no other. */
const OF_TOWER = { name: 'tower', walls: 'plain', roof: { shape: 'dome', look: 'metal' } };
const GROUND = { part: 'ground', of: 'block:good/town', across: 400, detail: 1, evidence: EVIDENCE };
/** Where the bridges are known from. */
const OF_BRIDGES = { source: 'block:good/source', sure: 'measured', facts: ['bridges'] };

const road = (north: number) => ({
  along: [
    [-50, north],
    [50, north],
  ],
  width: 4,
});
const hut = (east: number) => ({
  style: 'hut',
  height: 3,
  outline: [
    [east, 0],
    [east + 5, 0],
    [east, 5],
  ],
});

const tower = (east: number) => ({ ...hut(east), style: 'tower', height: 30 });
const tree = (north: number) => ({ stand: [[20, north, 9, 6]] });
const bridge = (north: number) => ({
  name: `bridge ${north}`,
  along: [
    { at: [-40, north], height: 9 },
    { at: [40, north], height: 9 },
  ],
  width: 6,
  deep: 1,
});

test('a ground that is told in several recipes is the same as one that is told in one', () => {
  const whole = worldOf(
    fileOf('whole.json', {
      ...GROUND,
      evidence: [...EVIDENCE, OF_BRIDGES],
      layers: [
        { name: 'paths', look: 'path', shapes: [road(1), road(2)] },
        { name: 'roads', look: 'road', shapes: [road(3), road(4), road(5)] },
      ],
      styles: [...STYLES, OF_TOWER],
      buildings: [hut(0), hut(10), tower(20), hut(30)],
      bridges: [bridge(1), bridge(2), bridge(3)],
      crowds: [
        { name: 'oaks', look: 'broadleaf', groups: [tree(1), tree(2), tree(3)] },
        { name: 'birches', look: 'broadleaf', groups: [tree(4), tree(5)] },
      ],
    }),
  );
  const [first, ...more] = [
    {
      ...GROUND,
      layers: [
        { name: 'paths', look: 'path' },
        { name: 'roads', look: 'road', shapes: [road(3)] },
      ],
      styles: STYLES,
      buildings: [hut(0)],
      bridges: [bridge(1)],
      crowds: [
        { name: 'oaks', look: 'broadleaf', groups: [tree(1)] },
        { name: 'birches', look: 'broadleaf' },
      ],
    },
    // The layers of a further recipe come in any order.
    {
      'more ground': 'block:good/town',
      layers: [
        { name: 'roads', shapes: [road(4)] },
        { name: 'paths', shapes: [road(1)] },
      ],
    },
    {
      'more ground': 'block:good/town',
      styles: [OF_TOWER],
      buildings: [hut(10), tower(20)],
      bridges: [bridge(2), bridge(3)],
      crowds: [{ name: 'birches', groups: [tree(4), tree(5)] }],
      evidence: [OF_BRIDGES],
    },
    {
      'more ground': 'block:good/town',
      layers: [
        { name: 'paths', shapes: [road(2)] },
        { name: 'roads', shapes: [road(5)] },
      ],
      buildings: [hut(30)],
      crowds: [{ name: 'oaks', groups: [tree(2), tree(3)] }],
    },
  ];
  expect(worldOf(fileOf('all.json', first, ...more))).toEqual(whole);
  // The ground itself may come after what adds to it.
  const files = [...more.map((recipe, at) => fileOf(`more-${at}.json`, recipe)), fileOf('own.json', first)];
  expect(worldOf(...files)).toEqual(whole);
});

test('no two recipes of a ground give a style the same name', () => {
  const [ground, north, south] = [
    { ...GROUND, styles: STYLES, buildings: [hut(0)] },
    { 'more ground': 'block:good/town', styles: [OF_TOWER], buildings: [tower(10)] },
    {
      'more ground': 'block:good/town',
      styles: [{ ...OF_TOWER, name: 'mast' }, OF_TOWER],
      buildings: [tower(20)],
    },
  ];
  const { faults = [] } = readWorld([
    { path: 'good.yaml', text: WITHOUT },
    fileOf('ground.json', ground),
    fileOf('north.json', north),
    fileOf('south.json', south),
  ]);
  expect(faults.map(({ path, said }) => `${path}: ${said}`)).toEqual([
    'south.json: Recipe 1, "styles", number 2, "name": This ground has a style "tower" already, in this recipe or in another one. Use that, or give this one a name of its own.',
  ]);
});

test('what stands where a further recipe clears the ground gives way, and what that recipe builds there stays', () => {
  // The middles of the huts lie at 1.67, 11.67, 21.67 and 31.67 m to the east, and 1.67 m to the north.
  const cleared = [
    [11, 0],
    [22, 0],
    [22, 5],
    [11, 5],
  ];
  const whole = worldOf(
    fileOf('whole.json', {
      ...GROUND,
      styles: [...STYLES, OF_TOWER],
      buildings: [hut(0), hut(30), tower(12), tower(13)],
    }),
  );
  const pieces = worldOf(
    fileOf('own.json', { ...GROUND, styles: STYLES, buildings: [hut(0), hut(10)] }),
    fileOf('north.json', { 'more ground': 'block:good/town', buildings: [hut(20), hut(30)] }),
    fileOf('tower.json', {
      'more ground': 'block:good/town',
      styles: [OF_TOWER],
      clears: [cleared],
      buildings: [tower(12), tower(13)],
    }),
  );
  expect(pieces).toEqual(whole);
});

test('what was gone before the new building came stays, and so does what stands beside the line', () => {
  const life = (start: number, end?: number) => ({ life: { start, ...(end === undefined ? {} : { end }) } });
  const clears = [
    [
      [-1, -1],
      [99, -1],
      [99, 9],
      [-1, 9],
    ],
    // Nothing is built inside this one, so nothing stands there at any time.
    [
      [-99, -1],
      [-50, -1],
      [-50, 9],
      [-99, 9],
    ],
  ];
  const { parts } = worldOf(
    fileOf('own.json', {
      ...GROUND,
      styles: STYLES,
      buildings: [
        { ...hut(0), ...life(1200, 1250) },
        { ...hut(10), ...life(1200, 1350) },
        { ...hut(20), ...life(1310) },
        { ...hut(30), ...life(1420) },
        hut(40),
        { ...hut(120), ...life(1310) },
        { ...hut(-60), ...life(1200, 1250) },
      ],
    }),
    fileOf('tower.json', {
      'more ground': 'block:good/town',
      styles: [OF_TOWER],
      clears,
      buildings: [{ ...tower(50), ...life(1300, 1400) }],
    }),
  );
  const [ground] = parts.filter((part) => part.kind === 'ground');
  expect(ground?.buildings.map(({ outline }) => outline[0]?.[0])).toEqual([0, 30, 120, 50]);
});

test('two recipes that clear the same piece of ground both lose what they build there', () => {
  const clears = [
    [
      [0, 0],
      [9, 0],
      [9, 9],
      [0, 9],
    ],
  ];
  const more = { 'more ground': 'block:good/town', clears };
  const { parts } = worldOf(
    fileOf('own.json', { ...GROUND, styles: STYLES, buildings: [hut(30)] }),
    fileOf('one.json', { ...more, buildings: [hut(0), hut(40)] }),
    fileOf('other.json', { ...more, buildings: [hut(1), hut(50)] }),
  );
  const [ground] = parts.filter((part) => part.kind === 'ground');
  expect(ground?.buildings.map(({ outline }) => outline[0]?.[0])).toEqual([30, 40, 50]);
});

test('what is wrong with a ground as a whole is told where it stands, in each of its files', () => {
  const old = { life: { start: 900 } };
  const { faults = [] } = readWorld([
    { path: 'good.yaml', text: WITHOUT },
    fileOf('ground.json', {
      ...GROUND,
      layers: [{ name: 'roads', look: 'road', shapes: [road(1), { ...road(2), ...old }] }],
      styles: STYLES,
      buildings: [hut(0)],
      crowds: [
        { name: 'oaks', look: 'broadleaf', groups: [tree(1)] },
        { name: 'birches', look: 'broadleaf', groups: [tree(2)] },
      ],
    }),
    // The first of its buildings gives way, so the one that is wrong is the second in its file and the first of the ground.
    fileOf('north.json', { 'more ground': 'block:good/town', buildings: [hut(1), { ...hut(20), ...old }] }),
    fileOf(
      'south.json',
      { 'more ground': 'block:good/town', buildings: [hut(30)] },
      {
        'more ground': 'block:good/town',
        layers: [{ name: 'roads', shapes: [road(3), road(4), { ...road(5), ...old }] }],
        clears: [
          [
            [-9, -9],
            [9, -9],
            [9, 9],
            [-9, 9],
          ],
        ],
        buildings: [{ ...hut(40), ...old }],
        bridges: [bridge(1), { ...bridge(2), ...old }],
        crowds: [{ name: 'birches', groups: [tree(3), { ...tree(4), ...old }] }],
      },
    ),
  ]);
  const ways = faults.map(({ path, said }) => `${path}: ${said.slice(0, said.indexOf(': This'))}`);
  expect(ways).toEqual([
    'ground.json: Recipe 1, "layers", number 1, "shapes", number 2, "life", "start"',
    'north.json: Recipe 1, "buildings", number 2, "life", "start"',
    'south.json: Recipe 2, "layers", number 1, "shapes", number 3, "life", "start"',
    'south.json: Recipe 2, "buildings", number 1, "life", "start"',
    'south.json: Recipe 2, "bridges", number 2, "life", "start"',
    'south.json: Recipe 2, "crowds", number 1, "groups", number 2, "life", "start"',
  ]);
});

function worldOf(...files: readonly RecipeFile[]): World {
  const { world, faults } = readWorld([{ path: 'good.yaml', text: WITHOUT }, ...files]);
  expect(faults).toBeUndefined();
  return world as World;
}

function fileOf(path: string, ...recipes: readonly unknown[]): RecipeFile {
  return { path, text: JSON.stringify(recipes) };
}
