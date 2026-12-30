import { join } from 'node:path';
import { expect, test } from 'vitest';
import { calendarOf } from '../../contract/time/calendar.ts';
import { type ExactDate, rightBefore } from '../../contract/time/dates.ts';
import { readGivenDate } from '../../contract/time/given.ts';
import { isThere, type Life } from '../../contract/time/life.ts';
import { filesIn, recipesIn } from '../../cook/command/recipes.ts';
import { expandedRecipes } from '../../cook/modules/expand.ts';
import { filesOf, materialsOf, worldIn } from '../worlds/worlds.ts';

const folder = join(import.meta.dirname, 'cities');
const files = recipesIn(folder);
const materials = materialsOf(
  'block:one/made-up',
  ...'glass cloth skin hair leather rubber stone wood leaf gravel asphalt'.split(' '),
);
const world = worldIn([...filesOf('one'), materials, ...files]);
const district = (city: string) => {
  const part = world.parts.find((p) => p.kind === 'ground' && p.of === `block:test-${city}/centre/district`);
  if (part?.kind !== 'ground') throw new Error('Missing district.');
  return part;
};
const present =
  (date: ExactDate) =>
  ({ life }: { life?: Life }) =>
    !life || isThere(date, life);

test('replacing one plot changes its shape and height on the same instant going either way', () => {
  const { buildings } = district('nyc');
  const edge = buildings[1]?.life?.start.date;
  if (!edge) throw new Error('Missing replacement date.');
  expect(buildings[0]?.life?.end?.date).toEqual(edge);
  expect(buildings[0]?.outline).not.toEqual(buildings[1]?.outline);
  const at = (date: ExactDate) => buildings.filter(present(date)).map((b) => b.height);
  expect([edge, rightBefore(edge), edge].map(at)).toEqual([[18.75], [6.5], [18.75]]);
});

test('an empty plot stays empty while other activities continue independently', () => {
  const { buildings, crowds } = district('london');
  const during = world.happenings.find((e) => e.id === 'block:test-london/history/visit')?.life.start.date;
  const stop = crowds.find((c) => c.name === 'traffic')?.life?.end?.date;
  if (!during || !stop) throw new Error('Missing history.');
  expect(buildings.filter(present(during))).toHaveLength(0);
  expect(crowds.filter(present(during)).map((c) => c.name)).toEqual(['traffic', 'walkers', 'lamps']);
  expect(crowds.filter(present(rightBefore(stop)))).toHaveLength(3);
  expect(crowds.filter(present(stop)).map((c) => c.name)).toEqual(['walkers', 'lamps']);
  expect(buildings.filter(present(stop)).map((b) => b.height)).toEqual([15]);
});

test('a street can change surface before traffic arrives, and have no motor era at all', () => {
  const { layers, crowds } = district('nyc');
  const paved = layers.find((l) => l.name === 'pavements')?.shapes[0]?.life?.start.date;
  if (!paved) throw new Error('Missing paving.');
  const visible = (date: ExactDate) => layers.filter((l) => l.shapes.some(present(date))).map((l) => l.name);
  expect(visible(rightBefore(paved))).toEqual(['track']);
  expect(visible(paved)).toEqual(['pavements']);
  expect(crowds.filter(present(paved)).map((c) => c.name)).toEqual(['walkers']);
  expect(visible(world.release.present)).toEqual(['pavements', 'carriageways']);
  const rome = district('rome');
  expect(rome.layers.map((l) => l.name)).toEqual(['pavements']);
  expect(rome.crowds.map((c) => c.name)).toEqual(['walkers']);
  expect(rome.buildings).toHaveLength(1);
  const calendar = calendarOf(world.release.calendar).value;
  if (!calendar) throw new Error('Missing calendar.');
  const opening = readGivenDate(-100, calendar).value?.date;
  expect(opening).toBeDefined();
  expect(rome.buildings[0]?.life?.start.date).toEqual(opening);
  expect(layers.find((l) => l.name === 'track')?.shapes[0]?.sure).toBeUndefined();
});

const source = filesIn(folder, /\.json$/);
test('folder layout and the ordering of the shared palette do not determine identity or output', () => {
  const other = expandedRecipes(
    source.toReversed().map((f, i) => ({
      ...f,
      path: f.path.endsWith('.assets.json') ? 'shared.assets.json' : `moved/${i}.module.json`,
    })),
  );
  expect(other.map((f) => f.text).sort()).toEqual(files.map((f) => f.text).sort());
});

test('reject ambiguous or invalid date histories in their source file', () => {
  const original = source.find((f) => f.path.endsWith('nyc/centre.module.json'));
  if (!original) throw new Error('Missing test input.');
  const palette = source.filter((f) => f.path.endsWith('.assets.json'));
  const module = JSON.parse(original.text);
  const data = module.parts[0].data;
  const first = data.plots[0].versions[0];
  for (const edit of [
    { until: 1790 },
    { until: 1900 },
    { until: 2000, lamps: { from: 1980, until: 2020 } },
    { plots: [...data.plots, ...data.plots] },
    { plots: [{ key: 'plot', versions: [first, { ...first, from: 1900 }] }] },
    { plots: [{ key: 'plot', versions: [{ ...first, until: undefined }, data.plots[0].versions[1]] }] },
    { plots: [{ key: 'plot', versions: [{ ...first, style: 20 }] }] },
    { traffic: { side: 'left', from: 1910, until: 1910 } },
    { traffic: { side: 'middle', from: 1910 } },
    { lamps: { from: 1750 } },
    { surfaces: [] },
    { surfaces: [{ from: 1801, kind: 'track' }] },
    { surfaces: [...data.surfaces, { from: 1900, kind: 'track' }] },
    { surfaces: [{ from: 1800, kind: 'other' }] },
    { streets: [[50, 1, [-100, 0, 100, 0]]] },
    { script: 'run' },
  ]) {
    const changed = structuredClone(module);
    Object.assign(changed.parts[0].data, edit);
    const text = JSON.stringify(changed);
    expect(() => expandedRecipes([...palette, { ...original, text }])).toThrow(/nyc\/centre\.module\.json/);
  }
});

test('one traffic rule serves both sides of a two-way road', () => {
  const lanes = (city: string) =>
    district(city)
      .crowds.find((c) => c.name === 'traffic')
      ?.groups.map((group) => ('aside' in group ? group.aside : []));
  expect(lanes('london')).toEqual([[-2], [-2]]);
  expect(lanes('nyc')).toEqual([[2], [2]]);
});

test('a time-limited survey ends its last building, paving and walkers together, even at year zero', () => {
  const temporary = source
    .filter((f) => f.path.endsWith('.assets.json') || f.path.endsWith('rome/centre.module.json'))
    .map((file) => {
      if (file.path.endsWith('.assets.json')) return file;
      const input = JSON.parse(file.text);
      input.parts[0].data.until = 0;
      return { ...file, text: JSON.stringify(input) };
    });
  const limited = worldIn([...filesOf('one'), materials, ...expandedRecipes(temporary)]);
  const id = 'block:test-rome/centre/district';
  const calendar = calendarOf(limited.release.calendar).value;
  if (!calendar) throw new Error('Missing calendar.');
  const end = readGivenDate(0, calendar).value?.date;
  const part = limited.parts.find((p) => p.kind === 'ground' && p.of === id);
  const place = limited.things.find((t) => t.id === id);
  if (!end || part?.kind !== 'ground' || !place) throw new Error('No temporary district.');
  const records = [place, ...part.buildings, ...part.layers.flatMap((l) => l.shapes), ...part.crowds];
  expect(records.length).toBe(4);
  for (const record of records) {
    expect(record.life?.end?.date).toEqual(end);
    expect(present(rightBefore(end))(record)).toBe(true);
    expect(present(end)(record)).toBe(false);
  }
});

test('an identical ground plot cannot be occupied twice, even when redrawn from another corner', () => {
  const module = source.find((f) => f.path.endsWith('nyc/centre.module.json'));
  if (!module) throw new Error('No survey.');
  const data = JSON.parse(module.text);
  const plots = data.parts[0].data.plots;
  const copy = {
    key: 'second',
    versions: [{ ...plots[0].versions[0], outline: [225, 225, 225, 125, 125, 125, 125, 225] }],
  };
  plots.push(copy);
  const expand = () =>
    expandedRecipes([
      ...source.filter((f) => f.path.endsWith('.assets.json')),
      { ...module, text: JSON.stringify(data) },
    ]);
  expect(expand).toThrow(/same footprint/);
  // A new owner can occupy the same space at the exact instant the previous one leaves.
  copy.versions[0].from = 1950;
  copy.versions[0].until = 1960;
  plots[0].versions.pop();
  expect(() => expand()).not.toThrow();
});

test('road geometry can remain while only sufficiently wide routes carry cars', () => {
  const module = source.find((f) => f.path.endsWith('nyc/centre.module.json'));
  if (!module) throw new Error('No survey.');
  const data = JSON.parse(module.text);
  const streets = data.parts[0].data.streets;
  streets.push(
    [1, 1, [-1000, 500, 1000, 500]],
    [20, 0, [-1000, 800, 1000, 800]],
    [20, 1, [-1000, 1200, 1000, 1200]],
  );
  const copy = expandedRecipes([
    ...source.filter((f) => f.path.endsWith('.assets.json')),
    { ...module, text: JSON.stringify(data) },
  ]);
  const ground = worldIn([...filesOf('one'), materials, ...copy]).parts.find(
    (p) => p.kind === 'ground' && p.of === 'block:test-nyc/centre/district',
  );
  if (ground?.kind !== 'ground') throw new Error('No district.');
  expect(ground.layers.find((l) => l.name === 'carriageways')?.shapes).toHaveLength(4);
  expect(ground.crowds.find((c) => c.name === 'traffic')?.groups).toHaveLength(3);
});
