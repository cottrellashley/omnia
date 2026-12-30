import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import directory from '../../apps/omnia/atlas/directory.json' with { type: 'json' };
import type { Stop } from '../../apps/omnia/atlas/records.ts';
import { crossingMesh, crossings } from '../../apps/omnia/metro/crossings.ts';
import {
  area,
  epochWeights,
  holdLevel,
  local,
  plan,
  type Request,
  regionAt,
  regions,
  sourcesFor,
} from '../../apps/omnia/metro/region.ts';
import type { Pair } from '../../contract/places.ts';

const path = join(import.meta.dirname, '../../apps/omnia/metro');
const cities = (directory as unknown as Stop[]).filter((r) => r.kind === 'district');
test('a region has a history, three real maps, a reachable survey, and a city-sized arrival', () => {
  expect(cities.length).toBeGreaterThanOrEqual(100);
  expect(Object.keys(regions).sort()).toEqual(cities.map((r) => r.id).sort());
  for (const r of cities) {
    const a = area(r);
    if (!a) throw Error(r.id);
    expect(a.width).toBeGreaterThanOrEqual(4700);
    expect(Math.hypot(...local(a.ground, r.ground)), r.id).toBeLessThan(15000);
    const dated = regions[r.id]?.years ?? [];
    expect(dated.length).toBeGreaterThanOrEqual(2);
    let last = -Infinity;
    for (const [year, radius] of dated) {
      expect(year).toBeGreaterThan(last);
      last = year;
      expect(radius).toBeGreaterThanOrEqual(0);
      const at = regionAt(r.id, year);
      regionAt(r.id, 2026);
      expect(regionAt(r.id, year)).toEqual(at);
    }
    for (const [folder, w, h] of [
      ['fields', 800, 800],
      ['epochs', 800, 800],
      ['urban', 640, 480],
    ] as const) {
      const bytes = readFileSync(join(path, folder, `${r.id}.png`));
      expect([bytes.readUInt32BE(0), bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
        0x89504e47,
        w,
        h,
      ]);
    }
  }
});
test('interpolate field estimates between nodes in either direction', () => {
  expect(epochWeights(1900)).toEqual([1, 0, 0, 0]);
  expect(epochWeights(1982.5)).toEqual([0.5, 0.5, 0, 0]);
  expect(epochWeights(1995)).toEqual([0, 0.5, 0.5, 0]);
  expect(epochWeights(2010)).toEqual([0, 0, 0.5, 0.5]);
  expect(epochWeights(2026)).toEqual([0, 0, 0, 1]);
  for (let y = 2030; y >= 1950; y -= 0.125) expect(epochWeights(y).reduce((a, b) => a + b)).toBeCloseTo(1, 8);
  expect(regionAt('pompeii', 78)?.radius).toBeGreaterThan(300);
  expect(regionAt('pompeii', 79)?.radius).toBe(0);
  expect(regionAt('yellowknife', 1933)?.radius).toBe(0);
});
test('historical sources and dated crossings survive reversible camera moves', () => {
  const ground: Pair = [-0.09, 51.51];
  const near = plan(ground, 1400, 1.6);
  const buildings = (year: number) => [
    ...new Set(
      sourcesFor(near, 'london', year)
        .filter((t) => t.layer === 'buildings')
        .map((r) => r.era),
    ),
  ];
  expect(buildings(210)).toEqual(['roman']);
  expect(buildings(1894)).toEqual(['london-1895']);
  expect(buildings(1930)).toEqual(['london-1895', undefined]);
  expect(buildings(2026)).toEqual([undefined]);
  expect(buildings(1894)).toEqual(['london-1895']);
  const names = (year: number) => crossings('london', year).map((b) => b.name);
  expect(names(1208)).toEqual([]);
  expect(names(1209)).toEqual(['Old London Bridge']);
  expect(names(1894)).toEqual(['London Bridge', 'Tower Bridge']);
  expect(names(1893)).toEqual(['London Bridge']);
  const vertices = crossingMesh(crossings('london', 1894), ground);
  expect(vertices.length).toBeGreaterThan(1000);
  expect(vertices.length % 24).toBe(0);
  expect(vertices.every(Number.isFinite)).toBe(true);
});
test('a previous level fills a loading gap only in the same area, layer and historical record', () => {
  const a: Request = { layer: 'buildings', z: 11, x: 99, y: 75, key: 'a' };
  const b = { ...a, z: 12, x: 198, y: 150, key: 'b' },
    c = { ...b, x: 199, key: 'c' };
  const some = (key: string) => key !== 'c';
  expect(holdLevel([a], [b, c], some)).toEqual([a]);
  expect(holdLevel([a], [b, c], () => true)).toEqual([b, c]);
  expect(holdLevel([a], [{ ...c, layer: 'base' }], some)).toEqual([]);
  expect(holdLevel([a], [{ ...c, era: 'london-1895' }], some)).toEqual([]);
  expect(holdLevel([a], [{ ...c, x: 523 }], some)).toEqual([]);
});
test('landmark visits resolve unique years inside the region with a traceable source', () => {
  for (const name of readdirSync(join(path, 'stops')).filter((n) => n.endsWith('.json'))) {
    const city = cities.find((r) => r.id === name.slice(0, -5));
    if (!city) throw Error(name);
    const marks = JSON.parse(readFileSync(join(path, 'stops', name), 'utf8')) as {
      year: number;
      source: string;
      ground: Pair;
      width: number;
    }[];
    const years = new Set<number>();
    for (const mark of marks) {
      expect(mark.year, name).toBeGreaterThanOrEqual(area(city)?.start ?? Infinity);
      expect(mark.year).toBeLessThanOrEqual(Number(city.end));
      expect(years.has(mark.year), name).toBe(false);
      years.add(mark.year);
      expect(mark.source).toMatch(/^https:\/\//);
      expect(Math.hypot(...local(mark.ground, city.ground)) + mark.width / 2).toBeLessThan(40000);
    }
  }
});
