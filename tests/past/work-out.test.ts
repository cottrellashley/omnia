import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import { type Fault, read } from '../../contract/reading.ts';
import type { Building, Region } from '../../tools/past/facts.ts';
import * as facts from '../../tools/past/facts.ts';
import type { Habits } from '../../tools/past/habits.ts';
import * as ways from '../../tools/past/habits.ts';
import { Past, RULES } from '../../tools/past/past.ts';
import * as madeUp from './made-up.ts';

const TOOL = resolve(import.meta.dirname, '../../tools/past/work-out.ts');

/** The same facts as somebody writes them in a file: a field of two words has a space in its name. */
function asWritten(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(asWritten);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([field, held]) => [
      field.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`),
      asWritten(held),
    ]),
  );
}

const saysOf = ({ faults = [] }: { readonly faults?: readonly Fault[] | undefined }) =>
  faults.map(({ path, said }) => `${path.join(', ')}: ${said}`);
const ofRegion = (changes: Partial<Region>) =>
  saysOf(read(facts.region, asWritten({ ...madeUp.region, ...changes })));
const ofHabits = (changes: Partial<Habits>) =>
  saysOf(read(ways.habits, asWritten({ ...madeUp.habits, ...changes })));

/** Lays the made-up region out in files, as the tool wants them, and starts it. */
function workedOut(habits: unknown = asWritten(madeUp.habits)): string {
  const folder = mkdtempSync(join(tmpdir(), 'past-'));
  const { box, square: side } = madeUp.region;
  mkdirSync(`${folder}/facts/squares`, { recursive: true });
  const write = (name: string, what: unknown) => writeFileSync(`${folder}/${name}`, JSON.stringify(what));
  write('facts/region.json', asWritten(madeUp.region));
  write('facts/ways.json', madeUp.ways);
  write('habits.json', habits);
  const squares = Object.groupBy(madeUp.square.buildings, ({ ring }) => {
    const [x, y] = middleOf(ring);
    return `${Math.floor((x - box[0]) / side)}_${Math.floor((y - box[1]) / side)}`;
  });
  for (const [name, buildings] of Object.entries(squares)) write(`facts/squares/${name}.json`, { buildings });
  execFileSync('node', [TOOL, `${folder}/facts`, `${folder}/habits.json`, `${folder}/answer`], {
    stdio: 'pipe',
  });
  return `${folder}/answer`;
}

function middleOf(ring: Building['ring']): readonly [number, number] {
  const sum = ring.reduce(([x, y], [u, v]) => [x + u, y + v] as const, [0, 0] as const);
  return [sum[0] / ring.length, sum[1] / ring.length];
}

describe('what somebody writes', () => {
  test('sound facts and habits are taken as they are', () => {
    expect(read(facts.region, asWritten(madeUp.region)).value).toEqual(madeUp.region);
    expect(read(ways.habits, asWritten(madeUp.habits)).value).toEqual(madeUp.habits);
    expect(read(facts.ways, madeUp.ways).value).toEqual(madeUp.ways);
    expect(read(facts.square, madeUp.square).value).toEqual(madeUp.square);
  });

  test('wrong ones are told in plain words, with the place where they stand', () => {
    const [shore] = madeUp.region.lands as [Region['lands'][number]];
    const [town] = madeUp.region.towns as [Region['towns'][number]];
    expect(ofRegion({ towns: [{ ...town, land: 'shoer' }] })).toEqual([
      ': The town "first" lies on the land "shoer", and no land has that name. The lands are shore.',
    ]);
    const people = [
      [1800, 9000],
      [1700, 1000],
    ] as const;
    expect(ofRegion({ lands: [{ ...shore, people }] })).toEqual([
      'lands, 0, people: "people" tells the year 1700 after 1800. Give the years in order, each once.',
    ]);
    expect(ofRegion({ box: [0, 0, 0, 10] })[0]).toContain('Give the four sides of a box');
    expect(ofHabits({ farms: { apart: 300, house: 'farm', barn: 'barn' } })[0]).toContain(
      'farms, house: No house is called "farm".',
    );
    expect(ofHabits({ plot: { width: 0, depth: 24, deepest: 40 } })[0]).toContain('Give a number above 0');
    expect(saysOf(read(facts.square, { buildings: [{ id: 'a' }] }))[0]).toContain(
      'Building 1 is no building.',
    );
  });
});

describe('the tool on files', () => {
  let answer = '';
  beforeAll(() => {
    answer = workedOut();
  });

  // Where this fails, every town gets another past. Where that is meant, give RULES in `tools/past/past.ts` the next
  // version, and write down here what that one gives.
  test('one version of the rules gives the same past for ever', () => {
    const told = createHash('sha256');
    const files = readdirSync(answer, { recursive: true })
      .map(String)
      .filter((name) => name.includes('.'));
    for (const file of files.sort()) told.update(file).update(readFileSync(`${answer}/${file}`));
    expect([RULES.version, told.digest('hex').slice(0, 16)]).toEqual([1, '0359bf0664c1c82c']);
    expect(JSON.parse(readFileSync(`${answer}/region.json`, 'utf8')).rules).toEqual(RULES);
  });

  test('it writes for every square what the rules say, however many squares are worked out side by side', () => {
    const past = new Past(madeUp.region, madeUp.habits, madeUp.ways, (cells) => {
      const isTown = new Uint8Array(cells.count);
      for (const { ring } of madeUp.square.buildings) {
        const [x, y] = ring[0] as readonly [number, number];
        for (const right of [-1, 0, 1]) {
          for (const up of [-1, 0, 1]) isTown[cells.at(x + right * cells.step, y + up * cells.step)] = 1;
        }
      }
      return isTown;
    });
    const files = readdirSync(`${answer}/squares`).sort();
    expect(files).toEqual(['0_0.json', '0_1.json', '1_0.json', '1_1.json']);
    let today = 0;
    for (const file of files) {
      const [column, row] = file.replace('.json', '').split('_').map(Number) as [number, number];
      const [west, south] = [-1000 + column * 1100, -1000 + row * 1100];
      const { gone } = past.in([west, south, west + 1100, south + 1100], madeUp.square);
      const told = JSON.parse(readFileSync(`${answer}/squares/${file}`, 'utf8'));
      expect(told.gone.map(([id]: [string]) => id)).toEqual(gone.map(({ id }) => id));
      today += told.buildings.length;
    }
    expect(today).toBe(madeUp.square.buildings.length);
    for (const sheet of ['land.u8', 'settled.f32', 'cleared.f32', 'made.f32', 'wet.u8', 'blocks.f32'])
      expect(existsSync(`${answer}/${sheet}`)).toBe(true);
    const region = JSON.parse(readFileSync(`${answer}/region.json`, 'utf8'));
    expect(region.streets.length).toBe(past.streets.length);
    expect(region.piers.length).toBe(past.piers.length);
  });

  test('it stops with a plain word when a file is wrong', () => {
    const { name: _, ...nameless } = asWritten(madeUp.habits) as Record<string, unknown>;
    expect(() => workedOut(nameless)).toThrow(/habits\.json cannot be used\.\s+name: "name" is missing/);
  });
});
