import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { directionOf, dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { filesIn } from '../../cook/command/recipes.ts';
import { expandedRecipes } from '../../cook/modules/expand.ts';
import { filesOf, materialsOf, worldIn } from '../worlds/worlds.ts';

const root = join(import.meta.dirname, '../../content/cosmos');
const files = filesIn(join(root, 'places/cities'), /\.json$/);
const plots = files.filter(({ path }) => path.endsWith('/centre.module.json'));
const library = files.filter(({ path }) => path.endsWith('.assets.json'));
const anchor = readFileSync(join(root, '../../tools/gather/atlas_cities.tsv'), 'utf8')
  .trimEnd()
  .split('\n')
  .slice(1)
  .map((line) => line.split('\t'));

interface Patch {
  centre: Pair;
  across: number;
  arrival: number;
}
interface Survey extends Patch {
  name: string;
  side: string;
  plots: [number, number | null, number | null, number[], ...number[][]][];
  streets: [number, number, number[]][];
  trees: number[];
  styles: string[];
  start: number;
  paved: number;
  motors: number;
  survey: number;
  land?: number[][];
  water: number[][];
  lawns: number[][];
}
interface Module {
  module: string;
  version: number;
  of: string;
  sources: {
    key: string;
    title: string;
    link?: string;
    licence: string;
    credit: string;
    onPicture?: string;
  }[];
  parts: [{ key: string; use: string; evidence: Record<string, string>; data: Survey }];
}
const city = plots.map(({ path, text }) => {
  const recipe: Module = JSON.parse(text);
  return { id: basename(dirname(path)), recipe, data: recipe.parts[0].data };
});

function apart(a: Pair, b: Pair) {
  const cosine = dot(directionOf(a), directionOf(b));
  return 6371000 * Math.acos(Math.max(-1, Math.min(1, cosine)));
}

test('coastal plots, streets and trees all end before the widest possible ground fade', () => {
  for (const { id, data } of city) {
    if (!data.land?.length) continue;
    // Coordinates are decimetres, the outer quarter of a survey may blend into the wider globe.
    const solid = (data.across / 2) * 10 * 0.75;
    const lines = [data.trees, ...data.streets.map((s) => s[2]), ...data.plots.map((p) => p[3])];
    let farthest = 0;
    for (const points of lines)
      for (let i = 0; i < points.length; i += 2) {
        farthest = Math.max(farthest, Math.hypot(points[i] ?? Infinity, points[i + 1] ?? Infinity));
      }
    expect(farthest, id).toBeLessThan(solid);
  }
});

test('each listed centre has its own identity, room on Earth and an arrival inside its survey', () => {
  expect(city.length).toBeGreaterThanOrEqual(100);
  expect(new Set(city.map((c) => c.recipe.module)).size).toBe(city.length);
  expect(new Set(city.map((c) => c.data.name)).size).toBe(city.length);
  const byId = new Map(city.map((c) => [c.id, c]));
  expect(byId.size).toBe(city.length);
  expect(new Set(anchor.map(([id]) => id)).size).toBe(anchor.length);
  for (const [
    id,
    name,
    lon,
    lat,
    ,
    side,
    ,
    ,
    siteLon,
    siteLat,
    source,
    start,
    paved,
    motors,
    module,
    coast,
  ] of anchor) {
    if (!id) throw Error('Missing city id');
    const entry = byId.get(id);
    if (!entry) throw Error(`Missing district ${id}`);
    expect(entry.recipe.module).toBe(module);
    const patch = entry.data;
    expect([patch.start, patch.paved, patch.motors, patch.survey]).toEqual([
      Number(start),
      Number(paved),
      Number(motors),
      2026,
    ]);
    expect(patch.start < patch.paved && patch.paved <= patch.motors && patch.motors < patch.survey).toBe(
      true,
    );
    expect(['yes', 'no']).toContain(coast);
    expect((patch.land?.length ?? 0) > 0, id).toBe(coast === 'yes');
    expect(['left', 'right']).toContain(side);
    expect(patch.name.startsWith(`${name} · `), id).toBe(true);
    expect(patch.side).toBe(side);
    expect(apart([Number(lon), Number(lat)], patch.centre), id).toBeLessThan(620);
    if (source) {
      expect(source).toMatch(/^https:\/\/whc\.unesco\.org\/en\/list\//);
      expect(name).toMatch(/approaches|visitor area/);
      const gap = apart([Number(siteLon), Number(siteLat)], patch.centre);
      expect(gap).toBeGreaterThan(patch.across / 2);
      expect(gap).toBeLessThan(5000);
    }
  }
  // Include the existing New York reservation and both Chicago modules in the collision check.
  const prior: Patch[] = [
    { centre: [-74.008, 40.7192564], across: 18400, arrival: 0 },
    ...filesIn(join(root, 'districts'), /chicago-.*\.module\.json$/).map(
      ({ text }) => (JSON.parse(text) as Module).parts[0].data,
    ),
  ];
  for (const { id, recipe, data } of city) {
    expect(recipe).toMatchObject({ version: 1, of: 'block:cosmos/earth' });
    expect(recipe.parts[0]).toMatchObject({ use: 'district/3', key: 'centre' });
    expect(data.arrival).toBeGreaterThan(0);
    expect(data.arrival).toBeLessThan(data.across / 2);
    for (const other of prior) {
      if (apart(data.centre, other.centre) <= (other.across + data.across) / 2)
        throw Error(`Overlapping district at ${id}`);
    }
    prior.push(data);
  }
});

test('a small common library supplies all surveyed buildings with explicit evidence limits', () => {
  const keys = new Set(
    library
      .filter(({ path }) => path.endsWith('/district.assets.json'))
      .flatMap(({ text }) => {
        const { assets, entries } = JSON.parse(text);
        return Object.keys(entries).map((key) => `${assets}/${key}`);
      }),
  );
  const uses = new Map<string, number>();
  let buildings = 0;
  let streets = 0;
  let knownFloors = 0;
  const gathered = new Set(anchor.map(([id]) => id));
  for (const { id, recipe, data } of city) {
    if (!gathered.has(id)) continue;
    const source = recipe.sources.find((s) => s.key === 'map');
    expect(source?.licence).toContain('ODbL');
    expect(source?.link).toBe('https://docs.overturemaps.org/attribution/');
    expect(source?.onPicture).toBe('© OpenStreetMap contributors, Overture Maps Foundation');
    expect(recipe.parts[0].evidence).toMatchObject({ map: 'worked out', model: 'example' });
    expect(data.streets.length, id).toBeGreaterThan(0);
    expect(data.plots.length, id).toBeGreaterThan(0);
    for (const style of data.styles) {
      expect(keys.has(style), id).toBe(true);
      uses.set(style, (uses.get(style) ?? 0) + 1);
    }
    for (const [style, floors, year, ...paths] of data.plots) {
      if (
        !data.styles[style] ||
        year !== null ||
        paths.some((r) => r.length < 6 || r.length % 2 || !r.every(Number.isSafeInteger))
      )
        throw Error(`Invalid compact survey or invented construction year in ${id}`);
      if (floors !== null) knownFloors++;
    }
    buildings += data.plots.length;
    streets += data.streets.length;
  }
  expect(buildings).toBeGreaterThan(30000);
  expect(knownFloors).toBeGreaterThan(9000);
  expect(knownFloors).toBeLessThan(buildings);
  expect(streets).toBeGreaterThan(12000);
  expect(Math.min(...uses.values())).toBeGreaterThan(1);
  expect(new Set(uses.keys())).toEqual(keys);
});

test('the ordinary reader retains street side, canal geometry, dated replacements and on-picture credits', () => {
  const examples = new Set(['london', 'amsterdam', 'rome', 'suva', 'recife']);
  const expanded = expandedRecipes([
    ...library,
    ...plots.filter(({ path }) => examples.has(basename(dirname(path)))),
  ]);
  const materials = materialsOf(
    'block:one/made-up',
    ...'glass cloth skin hair leather rubber stone wood leaf asphalt gravel bitumen turf concrete'.split(' '),
  );
  const world = worldIn([
    ...filesOf('one'),
    materials,
    ...expanded.map((file) => ({
      ...file,
      text: file.text.replaceAll('"block:cosmos/earth"', '"block:one/home"'),
    })),
  ]);
  for (const id of examples) {
    const part = world.parts.find((p) => p.of === `block:${id}/centre/district` && p.kind === 'ground');
    if (part?.kind !== 'ground') throw Error(`No ground for ${id}`);
    const data = city.find((c) => c.id === id)?.data;
    if (!data) throw Error(`No city record for ${id}`);
    expect(world.sources.find((s) => s.id === `block:${id}/source/map`)?.onPicture).toBe(
      '© OpenStreetMap contributors, Overture Maps Foundation',
    );
    expect(part.buildings.every((b) => b.sure === 'example')).toBe(true);
    expect(part.buildings.filter((b) => !b.life?.end)).toHaveLength(data.plots.length);
    expect(part.buildings.length).toBeGreaterThan(data.plots.length);
    const cars = part.crowds.find((c) => c.name === 'traffic');
    const offsets = cars?.groups.flatMap((g) => ('aside' in g ? g.aside : [])).filter((n) => n !== 0) ?? [];
    expect(offsets.length).toBeGreaterThan(0);
    expect(offsets.every((n) => (data.side === 'left' ? n < 0 : n > 0))).toBe(true);
    if (id === 'suva' || id === 'recife') {
      expect(data.land?.length).toBeGreaterThan(0);
      expect(part.layers[0]?.material).toBe('earth');
      expect(part.layers[0]?.shapes.length).toBe(data.land?.length);
    }
    if (id === 'amsterdam' || id === 'suva' || id === 'recife') {
      expect(data.water.length).toBeGreaterThan(0);
      expect(part.layers.find((l) => l.material === 'water')?.shapes).toHaveLength(data.water.length);
    }
  }
});

test('two plot rows cannot silently occupy the same physical footprint', () => {
  const source = plots.find((f) => f.path.endsWith('/london/centre.module.json'));
  if (!source) throw Error('Missing London');
  const recipe: Module = JSON.parse(source.text);
  const rows = recipe.parts[0].data.plots;
  const first = rows[0];
  if (!first) throw Error('Missing plot');
  const cells = first[3];
  rows.push([first[0], first[1], null, [...cells.slice(2), ...cells.slice(0, 2)]]);
  expect(() => expandedRecipes([...library, { ...source, text: JSON.stringify(recipe) }])).toThrow(
    /occupy the same footprint/,
  );
});
