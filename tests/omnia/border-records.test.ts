import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import {
  adjacent,
  firstYear,
  frame,
  highlights,
  lastYear,
  yearFrom,
  yearName,
  yearOf,
} from '../../apps/omnia/borders/dates.ts';
import {
  availableAt,
  bordersAt,
  parseIndex,
  readPeriod,
  type Territory,
} from '../../apps/omnia/borders/records.ts';
import changes from '../../apps/omnia/borders/years.json' with { type: 'json' };
import type { Pair } from '../../contract/places.ts';
import type { Calendar } from '../../contract/time/calendar.ts';
import { gregorian } from '../../contract/time/gregorian.ts';

function read(file: string): unknown {
  const url = new URL(`../../apps/omnia/borders/data/${file.replace('.json', '.atlas')}`, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8'));
}

const index = parseIndex(read('borders.json'));

function open(year: number) {
  const period = availableAt(index, year);
  if (!period) throw new Error(`No file for year ${year}.`);
  return readPeriod(read(period.file), period, index);
}

test('type any displayed year and walk every change in either direction', () => {
  for (let year = firstYear; year <= lastYear; year++) expect(yearFrom(yearName(year))).toBe(year);
  for (const bad of ['0', '0 BC', '-2', '2500 CE', '4000 BCE', 'AD 3 BC', '1C'])
    expect(yearFrom(bad)).toBeUndefined();
  const stops = [...changes, lastYear];
  for (const [i, year] of stops.entries()) {
    expect(adjacent(year)).toEqual({ previous: stops[i - 1], next: stops[i + 1] });
  }
});

test('the release calendar changes maps at New Year, including the end of 1 BC', () => {
  const calendar = gregorian('2000-01-01').value as Calendar;
  const first = open(firstYear);
  function at(date: string) {
    const instant = calendar.read(date).value?.from;
    if (!instant) throw new Error(date);
    return bordersAt(first, yearOf(calendar, instant));
  }
  expect(at('-3400-12-31 23:59:59.999999999')).toEqual([]);
  const earliest = at('-3399-01-01');
  expect(earliest.map((t) => t.polity.name)).toEqual(['Sumerian City-States']);
  expect(earliest[0]?.rings[0]).toHaveLength(25);
  expect(earliest[0]?.rings[0]?.slice(0, 4)).toEqual([
    [44.68, 32.75],
    [44.57, 32.49],
    [44.56, 32.43],
    [44.71, 32.43],
  ]);
  expect(at('-3200-12-31')).toBe(earliest);
  expect(at('-3199-01-01').map((t) => t.polity.id)).toEqual(['elam', 'sumerian-city-states']);
  expect(at('-2999-01-01')).toHaveLength(4);
  const finalBC = at('0-12-31 23:59:59.999999999');
  expect(at('0-02-29')).toBe(finalBC);
  expect(at('0-03-01')).toBe(finalBC);
  expect(finalBC).toHaveLength(43);
  expect(at('1-01-01')).toHaveLength(44);
  expect(at('1-01-01').some((t) => t.polity.id === 'indo-parthians')).toBe(true);
  expect(at('0-01-01')).toBe(finalBC);
});

test('a name may disappear and return within its dates in the index', () => {
  const ancient = open(-2199);
  const cities = (year: number) =>
    bordersAt(ancient, year).find((t) => t.polity.id === 'sumerian-city-states');
  expect(cities(-2299)?.rings).toHaveLength(1);
  expect(cities(-2199)).toBeUndefined();
  expect(cities(-2099)?.rings).toHaveLength(2);
  expect(cities(-2199)).toBeUndefined();
});

test('the last file holds the last reconstruction through 2025 and ends before 2026', () => {
  const recent = open(lastYear);
  expect(lastYear).toBe(2024);
  expect(bordersAt(recent, 2024)).toHaveLength(193);
  expect(bordersAt(recent, 2025)).toBe(bordersAt(recent, 2024));
  expect(bordersAt(recent, 2026)).toEqual([]);
  expect(availableAt(index, 2026)).toBeUndefined();
});

interface Span {
  polity: string;
  from: number;
  to: number;
  rings: number[][];
}

// The same ring can start at another corner when a new file divides up the shared lines.
function sameOutline(a: readonly Pair[], b: readonly Pair[]): boolean {
  if (a.length !== b.length) return false;
  return a.some((_, offset) =>
    b.every(([x, y], i) => {
      const [u, v] = a[(offset + i) % a.length] as Pair;
      return x === u && y === v;
    }),
  );
}

function inspect(ring: readonly Pair[], id: string) {
  const corners = new Set<string>();
  let previous = ring.at(-1) as Pair;
  let area = 0;
  for (const point of ring) {
    if (previous[0] === point[0] && previous[1] === point[1]) throw new Error(`Repeated endpoint in ${id}.`);
    area += previous[0] * point[1] - point[0] * previous[1];
    corners.add(String(point));
    previous = point;
  }
  if (!area) throw new Error(`No area in ${id}.`);
  // Simplification leaves some rings touching themselves at a corner.
  return { hole: area < 0, touches: corners.size < ring.length };
}

test('all 15 files agree with a direct scan of source spans for every year, forwards and back', () => {
  expect(index.periods).toHaveLength(15);
  expect(index.polities).toHaveLength(1594);
  const mapped = new Set<string>();
  const starts = new Set<number>();
  const continuing = new Map<string, Territory>();
  let next = firstYear;
  const counts = { spans: 0, rings: 0, holes: 0, touches: 0, joins: 0 };
  expect(availableAt(index, firstYear - 1)).toBeUndefined();
  for (const period of index.periods) {
    expect(period.from).toBe(next);
    next = period.to;
    const source = read(period.file) as { spans: Span[] };
    const data = readPeriod(source, period, index);
    for (const [id, year] of [
      ...highlights,
      ...index.polities.filter((p) => !p.whole).map((p) => [p.id, p.from] as const),
    ]) {
      if (year < period.from || year >= period.to) continue;
      const t = bordersAt(data, year).find((t) => t.polity.id === id);
      if (!t) throw new Error(`No visit to ${id} in ${year}`);
      const { lon, lat, width } = frame(t);
      expect(Math.abs(lon) <= 180 && Math.abs(lat) <= 90 && width >= 800_000 && width <= 13_000_000).toBe(
        true,
      );
    }
    expect(bordersAt(data, period.from - 1)).toEqual([]);
    expect(bordersAt(data, period.to)).toEqual([]);
    const arriving = new Map(bordersAt(data, period.from).map((t) => [t.polity.id, t]));
    for (const [id, before] of continuing) {
      const after = arriving.get(id);
      if (!after) throw new Error(`Lost ${id} at the start of ${period.file}.`);
      expect(after.rings).toHaveLength(before.rings.length);
      expect(
        before.rings.every((ring, i) => sameOutline(ring, after.rings[i] as readonly Pair[])),
        id,
      ).toBe(true);
      counts.joins++;
    }
    continuing.clear();
    const seen = new Map<number, readonly Territory[]>();
    for (let year = period.from; year < period.to; year++) {
      expect(availableAt(index, year)).toBe(period);
      const raw = source.spans.filter((s) => s.from <= year && year < s.to);
      const here = bordersAt(data, year);
      expect(
        here.map((t) => t.polity.id),
        String(year),
      ).toEqual(raw.map((s) => s.polity));
      seen.set(year, here);
      // A span can be repeated in the next file. Count it only in its first year.
      for (const [i, s] of raw.entries()) {
        const t = here[i] as Territory;
        if (year === period.to - 1 && s.to > period.to) continuing.set(s.polity, t);
        if (s.from !== year) continue;
        mapped.add(s.polity);
        starts.add(s.from);
        if (s.to < 2026) starts.add(s.to);
        counts.spans++;
        expect(t.rings).toHaveLength(s.rings.length);
        for (const ring of t.rings) {
          const { hole, touches } = inspect(ring, s.polity);
          counts.rings++;
          if (hole) counts.holes++;
          if (touches) counts.touches++;
        }
      }
    }
    for (let year = period.to - 1; year >= period.from; year--)
      expect(bordersAt(data, year)).toBe(seen.get(year));
  }
  expect(next).toBe(2026);
  expect([...starts].sort((a, b) => a - b)).toEqual(changes);
  expect(mapped).toEqual(new Set(index.polities.filter((p) => !p.whole).map((p) => p.id)));
  expect(mapped.size).toBe(1551);
  expect(counts).toEqual({
    joins: 1456,
    spans: 11277,
    rings: 72815,
    holes: 2784,
    touches: 57,
  });
});

const period = { from: 0, to: 2, file: 'example.json' };
const header = { format: 'borders@1', time: 'year' };
const catalogue = {
  ...header,
  periods: [period],
  polities: ['west', 'east'].map((id) => ({ from: 0, to: 2, id, name: id, region: 'land' })),
};
const example = {
  ...header,
  from: 0,
  to: 2,
  step: 0.1,
  lines: [
    [10, 0, 0, 5, 0, 5], // shared frontier
    [10, 10, -10, 0, 0, -10, 10, 0],
    [10, 0, 10, 0, 0, 10, -10, 0],
    [2, 2, 0, 2, 2, 0, 0, -2, -2, 0], // hole
    [40, 0, 10, 0, 0, 10, -10, -10], // island
  ],
  spans: [
    { from: 0, to: 1, polity: 'west', rings: [[0, 1], [3], [4]] },
    { from: 0, to: 2, polity: 'east', rings: [[-1, 2]] },
    { from: 1, to: 2, polity: 'west', rings: [[0, 1], [3]] },
  ],
};

test('one frontier runs both ways and changing one island keeps the other rings and holes', () => {
  const data = readPeriod(example, period, parseIndex(catalogue));
  const later = bordersAt(data, 1);
  const [west, east] = bordersAt(data, 0);
  expect(west?.rings).toEqual([
    [
      [1, 0],
      [1, 0.5],
      [1, 1],
      [0, 1],
      [0, 0],
    ],
    [
      [0.2, 0.2],
      [0.2, 0.4],
      [0.4, 0.4],
      [0.4, 0.2],
    ],
    [
      [4, 0],
      [5, 0],
      [5, 1],
    ],
  ]);
  expect(east?.rings).toEqual([
    [
      [1, 1],
      [1, 0.5],
      [1, 0],
      [2, 0],
      [2, 1],
    ],
  ]);
  expect(east?.rings[0]?.[1]).toBe(west?.rings[0]?.[1]);
  expect(later[0]).toBe(east);
  expect(later[1]?.rings).toHaveLength(2);
  expect(later[1]?.rings[0]).toBe(west?.rings[0]);
  expect(later[1]?.rings[1]).toBe(west?.rings[1]);
  expect(bordersAt(data, 1)).toBe(later);
});

test('bad dates, broken references and lines that do not join fail before display', () => {
  const toy = parseIndex(catalogue);
  expect(() => parseIndex({ ...catalogue, periods: [period, { ...period, file: 'other.json' }] })).toThrow();
  expect(() =>
    parseIndex({ ...catalogue, polities: [...catalogue.polities, ...catalogue.polities] }),
  ).toThrow();
  for (const change of [
    { format: 'borders@2' },
    { time: 'month' },
    { from: -1 },
    { to: 3 },
    { step: 0 },
    { step: NaN },
    { lines: [[0, 0, 1]] },
    { lines: [[0, 0, 2000, 0]] },
    { lines: [[0, 0, 0, 0]] },
    { spans: [...example.spans, ...example.spans] },
  ])
    expect(() => readPeriod({ ...example, ...change }, period, toy)).toThrow();
  for (const change of [
    { from: 1 },
    { to: 0.5 },
    { polity: 'unknown' },
    { rings: [] },
    { rings: [[-6]] },
    { rings: [[0]] },
    { rings: [[0, 2]] },
    { rings: [[0, -1, 1]] },
  ]) {
    const spans = [{ ...example.spans[0], ...change }];
    expect(() => readPeriod({ ...example, spans }, period, toy)).toThrow();
  }
});
