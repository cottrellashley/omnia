import { join } from 'node:path';
import { expect, test } from 'vitest';
import { recipesIn } from '../../cook/command/recipes.ts';
import district from '../../cook/modules/kinds/district-1.ts';
import { filesOf, materialsOf, worldIn } from '../worlds/worlds.ts';

const data = {
  name: 'Market Hill',
  centre: [11, 31],
  elevation: 16,
  across: 80,
  arrival: 35,
  start: 1830,
  paved: 1880,
  motors: 1910,
  survey: 2015,
  styles: [
    {
      name: 'shop',
      walls: 'punched',
      material: 'brick',
      floor: 3,
      bay: 2,
      roof: { shape: 'flat', look: 'gravel' },
    },
    {
      name: 'loft',
      walls: 'house',
      material: 'wood',
      floor: 4,
      bay: 2,
      roof: { shape: 'gabled', look: 'shingles', pitch: 30 },
    },
  ],
  plots: [
    [1, 3, 1951, [-120, 80, 120, 80, 120, 190, -120, 190]],
    [0, null, null, [0, -100, 90, -100, 90, -195, 0, -195]],
  ],
  streets: [[80, 1, [-310, 0, 310, 0]]],
  trees: [-160, 110],
};
function build(changes: Record<string, unknown> = {}) {
  const [town, ground] = district({
    of: 'block:one/home',
    id: (key) => `block:test/site/${key}`,
    evidence: [{ source: 'block:one/made-up', sure: 'example' }],
    data: { ...data, ...changes },
  });
  return { town, ground };
}

test('a dated plot replaces its predecessor exactly once and keeps the surveyed outline and style', () => {
  const { town, ground } = build({ plots: data.plots.slice(0, 1) });
  expect(town).toMatchObject({
    parent: 'block:one/home',
    place: { ground: data.centre, height: 16 },
    life: { start: 1830 },
  });
  const outline = [
    [-12, 8],
    [12, 8],
    [12, 19],
    [-12, 19],
  ];
  expect(ground).toMatchObject({
    of: 'block:test/site/district',
    arrival: 35,
    buildings: [
      { outline, style: 'shop', life: { end: 1951 }, sure: 'example' },
      { outline, style: 'loft', height: 12, construction: 'rise', life: { start: 1951 }, sure: 'worked out' },
    ],
  });
});

test('a second plot never changes the date or appearance of a neighbour, even with missing years and storeys', () => {
  const only = build({ plots: data.plots.slice(1) }).ground as { buildings: unknown[] };
  const both = build().ground as { buildings: unknown[] };
  expect(both.buildings.slice(-only.buildings.length)).toEqual(only.buildings);
  expect(only.buildings.at(-1)).toMatchObject({ sure: 'example' });
});

test('a street has a single path for paving and traffic. The return lane follows the reversed path', () => {
  const along = [
    [-31, 0],
    [31, 0],
  ];
  const { ground } = build();
  expect(ground).toMatchObject({
    layers: [
      { shapes: [{ along, life: { end: 1880 } }] },
      { shapes: [{ along, life: { start: 1880 } }] },
      { shapes: [{ along, width: 8 }] },
    ],
    crowds: expect.arrayContaining([
      expect.objectContaining({
        name: 'traffic',
        life: { start: 1910 },
        groups: [expect.objectContaining({ along }), expect.objectContaining({ along: along.toReversed() })],
      }),
    ]),
  });
});

test('reject incomplete surveys, invalid palette references, dates and geometry before cooking', () => {
  for (const bad of [
    { streets: [] },
    { plots: [] },
    { plots: [[3, 1, 1900, [0, 0, 10, 0, 0, 10]]] },
    { plots: [[0, 1, 2020, [0, 0, 10, 0, 0, 10]]] },
    { plots: [[0, 0, 1900, [0, 0, 10, 0, 0, 10]]] },
    { motors: 200, header: true },
    { streets: [[30, 0, [-100, 0, 2]]] },
    { trees: [500, 0] },
    { plots: [[0, 1, 1900, [0.01, 0, 10, 0, 0, 10]]] },
    { centre: [11, 91] },
    { survey: 1800 },
  ])
    expect(() => build(bad)).toThrow();
});

test('both real districts can join an unrelated globe through the ordinary reader', () => {
  const modules = recipesIn(join(import.meta.dirname, '../../content/cosmos/districts'))
    .filter(
      (file) =>
        file.path.endsWith('chicago-loop.module.json') ||
        file.path.endsWith('chicago-wicker-park.module.json'),
    )
    .map((file) => ({ ...file, text: file.text.replaceAll('"block:cosmos/earth"', '"block:one/home"') }));
  const materials = materialsOf(
    'block:one/made-up',
    'glass',
    'cloth',
    'skin',
    'hair',
    'leather',
    'rubber',
    'stone',
    'wood',
    'leaf',
    'asphalt',
    'gravel',
    'bitumen',
    'turf',
    'concrete',
  );
  const world = worldIn([...filesOf('one'), materials, ...modules]);
  const grounds = world.parts.filter(
    (part) => part.kind === 'ground' && part.of.startsWith('block:chicago-'),
  );
  expect(grounds).toHaveLength(2);
  for (const part of grounds) {
    if (part.kind !== 'ground') throw new Error('Expected a ground recipe.');
    expect(part.buildings.length).toBeGreaterThan(200);
    expect(part.styles.slice(0, 2).map((style) => style.name)).toEqual(['row', 'stone']);
    expect(part.styles.some((style) => style.roof.shape === 'gabled')).toBe(part.of.includes('wicker-park'));
    const district = world.things.find((thing) => thing.id === part.of);
    // A flat local patch must not taper a city's sea-level altitude to zero around its rim.
    expect(district?.place).toMatchObject({ height: 0 });
    expect(part.crowds.map((c) => c.look)).toEqual(['broadleaf', 'car or cab', 'person', 'lamp']);
    expect(part.buildings.every((b) => b.construction === 'rise' && b.life)).toBe(true);
  }
});
