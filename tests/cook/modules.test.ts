import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readWorld } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { packsAsked } from '../../cook/command/pack.ts';
import { recipesIn, recipesSharedBy, worldAsked } from '../../cook/command/recipes.ts';
import { namesIn, timesIn } from '../../cook/directory/indexes.ts';
import { distinctModules, expanded, expandedRecipes } from '../../cook/modules/expand.ts';
import { ownCheck } from '../../cook/own-check.ts';

const of = 'block:one/home';
const sources = [{ key: 'survey', title: 'Test shoreline', credit: 'An example', licence: 'An example' }];
const evidence = { survey: 'example' };
const event = {
  key: 'first',
  name: 'At the shore',
  ground: [-44, 55],
  start: 1840,
  end: 1990,
  rank: 5,
  width: 42000,
};
const events = { key: 'history', use: 'events/1', evidence, data: [event] };
const frames = [
  [
    1820,
    [
      [-45, 54],
      [-42, 54],
      [-42, 56],
      [-45, 56],
    ],
  ],
  [
    1910,
    [
      [-45, 54],
      [-43, 54],
      [-43, 56],
      [-45, 56],
    ],
  ],
];
const area = { name: 'Shore', detail: 2000, look: 'sea', material: 'water', frames };
const shapes = { key: 'lake', use: 'shapes/1', evidence, data: area };
const base = { module: 'basin', version: 1, of, sources, parts: [events, shapes] };
const path = 'local.module.json';
const source = (change: object = {}) => ({ path, text: JSON.stringify({ ...base, ...change }) });

test('a dropped-in module reaches the command reader, with ordinary evidence, layers and dates', async () => {
  const root = mkdtempSync(join(tmpdir(), 'omnia-drop-'));
  try {
    cpSync('tests/worlds/one', root, { recursive: true });
    mkdirSync(join(root, 'regions'));
    const file = join(root, 'regions', path);
    writeFileSync(file, source().text);
    const asked = worldAsked('check', [root], { check: ownCheck });
    if ('fault' in asked) throw new Error(asked.fault);
    const { world } = asked;
    expect(world.happenings.find((h) => h.id === 'block:basin/history/first')).toMatchObject({
      where: { thing: of, ground: event.ground },
      evidence: [{ source: 'block:basin/source/survey', sure: 'example' }],
    });
    expect(world.parts.find((p) => p.name.includes('basin.lake'))).toMatchObject({
      kind: 'map on a globe',
      layers: [
        {
          change: 'grows',
          keys: [{ shapes: [{ outline: frames[0]?.[1] }] }, { shapes: [{ outline: frames[1]?.[1] }] }],
        },
      ],
    });
    const first = world.happenings.find((h) => h.id === 'block:basin/history/first');
    if (!first) throw new Error('The shoreline event was not installed.');
    const busy = blockOf({
      ...world,
      happenings: [
        first,
        ...Array.from({ length: 499 }, (_, i) => ({
          ...first,
          id: `block:basin/history/other-${i}`,
          rank: first.rank + 1,
          names: first.names.map((one) => ({ ...one, name: `Other ${i}` })),
        })),
      ],
    });
    expect(timesIn(busy)[0]?.entries.some((row) => row.id === first.id)).toBe(false);
    const arrival = namesIn(busy)
      .flatMap((piece) => piece.entries)
      .find((row) => row.name === event.name);
    expect(arrival?.of).toMatchObject({
      doubt: first.life.start.doubt,
      place: { on: of, at: event.ground, width: event.width },
    });
    writeFileSync(file, source({ version: 99 }).text);
    expect(worldAsked('check', [root])).toMatchObject({ fault: expect.stringContaining(path) });
    expect(await packsAsked(root)).toEqual([{ fault: expect.stringContaining(path) }]);
    rmSync(file);
    expect(recipesIn(root).map((f) => f.text)).toEqual(recipesIn('tests/worlds/one').map((f) => f.text));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('500 independent modules compose once and keep identities under reordering and a local correction', () => {
  const files = Array.from({ length: 500 }, (_, i) =>
    expanded({ ...source({ module: `area-${i}`, parts: [events] }), path: `area-${i}.module.json` }),
  );
  distinctModules(files);
  const recipes = recipesIn('tests/worlds/one');
  const read = (additional: typeof files) => {
    const result = readWorld([...recipes, ...additional], ownCheck);
    if (!result.world) throw new Error(JSON.stringify(result.faults.slice(0, 2)));
    return result.world.happenings
      .filter((h) => h.id.startsWith('block:area-'))
      .map(({ id, life }) => [id, life.start.date.day])
      .sort();
  };
  const original = read(files);
  expect(original).toHaveLength(500);
  expect(read(files.toReversed())).toEqual(original);
  const amended = expanded(
    source({ module: 'area-36', parts: [{ ...events, data: [{ ...event, start: 1841 }] }] }),
  );
  expect(read(files.with(36, amended)).filter(([, date], i) => original[i]?.[1] !== date)).toEqual([
    ['block:area-36/history/first', expect.any(Number)],
  ]);
});

test('namespaces are unique even across folders shared by the release', () => {
  const root = mkdtempSync(join(tmpdir(), 'omnia-share-'));
  try {
    mkdirSync(join(root, 'content', 'shared'), { recursive: true });
    writeFileSync(
      join(root, 'content', 'shared', path),
      source({ sources: [...sources, { ...sources[0], key: 'other' }] }).text,
    );
    expect(() =>
      recipesSharedBy(
        [expanded(source()), { path: 'release.yaml', text: 'release: one\nwith: [content/shared]\n' }],
        root,
      ),
    ).toThrow(/basin.*both/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('broken or executable input cannot enter the world or select an arbitrary compiler', () => {
  expect(() =>
    expanded({ path, text: source().text.replace('"version":1', '"version":2,"version":1') }),
  ).toThrow(/twice/);
  for (const change of [
    { module: '../file' },
    { of: 'unknown' },
    { version: 0 },
    { script: 'file' },
    { sources: [...sources, ...sources] },
    { parts: [events, events] },
    { parts: [] },
    ...['../../private', 'constructor', '__proto__', 'events/2'].map((use) => ({
      parts: [{ ...events, use }],
    })),
    ...[
      { evidence: {} },
      { evidence: { ghost: 'example' } },
      { evidence: { survey: 'fact' } },
      { data: [event, event] },
      { data: [{ ...event, ground: [100, 130] }] },
    ].map((change) => ({ parts: [{ ...events, ...change }] })),
    ...[
      frames.slice(0, 1),
      frames.toReversed(),
      [
        frames[0],
        [
          1850,
          [
            [0, 1],
            [1, 1],
            [0, 2],
          ],
        ],
      ],
    ].map((frames) => ({ parts: [{ ...shapes, data: { ...area, frames } }] })),
  ])
    expect(() => expanded(source(change)), JSON.stringify(change)).toThrow(/local\.module\.json/);
});

test('asset references resolve independently of order and fail closed on duplicate libraries or missing names', () => {
  const library = {
    path: 'shared.assets.json',
    text: JSON.stringify({
      assets: 'homes',
      version: 1,
      entries: {
        stone: {
          name: 'stone',
          walls: 'punched',
          material: 'brick',
          floor: 3,
          bay: 2,
          roof: { shape: 'flat', look: 'gravel' },
        },
      },
    }),
  };
  const district = {
    use: 'district/1',
    key: 'streets',
    evidence,
    data: {
      name: 'Town',
      centre: [0, 0],
      elevation: 0,
      across: 300,
      start: 1800,
      paved: 1860,
      motors: 1900,
      survey: 2000,
      styles: ['homes/stone'],
      plots: [[0, 2, 1910, [-90, 10, 90, 10, 90, 100, -90, 100]]],
      streets: [[80, 1, [-300, -80, 300, -80]]],
      trees: [-140, 100],
    },
  };
  const first = source({ parts: [district] });
  const second = source({ module: 'other', parts: [district] });
  const made = expandedRecipes([first, second, library]);
  expect(made).toEqual(expandedRecipes([library, first, second]));
  expect(made).toHaveLength(2);
  for (const file of made) expect(JSON.parse(file.text).at(-1).styles).toMatchObject([{ name: 'stone' }]);
  expect(() => expandedRecipes([library, library])).toThrow(/Duplicate/);
  expect(() => expandedRecipes([first])).toThrow(/homes\/stone/);
  expect(() =>
    expandedRecipes([library, { ...first, text: first.text.replace('homes/stone', '../stone') }]),
  ).toThrow(/Unknown asset/);
});

test('only disjoint, contemporaneous surfaces can share a layer, never across another layer', () => {
  const patch = (module: string, longitude: number, options: object = {}) => {
    const front = (date: number, size: number) => [
      date,
      [
        [longitude, 0],
        [longitude + size, 0],
        [longitude + size, size],
        [longitude, size],
      ],
    ];
    return expanded(
      source({
        module,
        parts: [{ ...shapes, data: { ...area, frames: [front(1800, 0.2), front(1900, 0.1)], ...options } }],
      }),
    );
  };
  const worldOf = (...patches: ReturnType<typeof patch>[]) => {
    const result = readWorld([...recipesIn('tests/worlds/one'), ...patches]);
    if (!result.world) throw new Error(JSON.stringify(result.faults.slice(0, 2)));
    return blockOf(result.world)
      .maps(of)
      .filter((map) => map.name.startsWith('Shore '));
  };
  const one = patch('a', 20),
    two = patch('b', 22),
    last = patch('c', 24);
  const merged = worldOf(one, two, last);
  expect(merged).toHaveLength(1);
  expect(merged[0]?.layers[0]?.keys.map((key) => key.shapes.map((s) => s.outline[0]))).toEqual([
    [
      [20, 0],
      [22, 0],
      [24, 0],
    ],
    [
      [20, 0],
      [22, 0],
      [24, 0],
    ],
  ]);
  expect(worldOf(last, one, two)).toEqual(merged);
  expect(worldOf(one, patch('b', 20.05))).toHaveLength(2);
  for (const options of [
    { surface: 'ice on land' },
    { detail: 5000 },
    { end: 2000 },
    { look: 'ice' },
    { plate: 'north' },
  ]) {
    expect(worldOf(one, patch('b', 22, options), last)).toHaveLength(3);
  }
  const crossing = patch('b', 22, {
    frames: [
      [
        1800,
        [
          [21, 0],
          [21.1, 0],
          [21.1, 0.1],
          [21, 0.1],
        ],
      ],
      [
        1900,
        [
          [19, 0],
          [19.1, 0],
          [19.1, 0.1],
          [19, 0.1],
        ],
      ],
    ],
  });
  expect(worldOf(one, crossing)).toHaveLength(2);
});
