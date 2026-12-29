import { beforeAll, describe, expect, test } from 'vitest';
import type { ShareByDate } from '../../contract/amounts.ts';
import type { Bridge } from '../../contract/bridges.ts';
import type { File, GroundCrowd, Stood } from '../../contract/ground-crowds.ts';
import { lengthOfLine } from '../../contract/ground-crowds.ts';
import type { Offset } from '../../contract/plane.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { numberOfCrowd } from '../../kit/looks/crowds.ts';
import { numberOfFile } from '../../kit/templates/crowd/chip.ts';
import { type Stretch, someOfCrowdAt } from '../../kit/templates/crowd/packed.ts';
import { randomWholes } from '../random.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked } from './cooked.ts';
import { laidIn } from './laid.ts';
import { type RowOnPage, rowsOnPages } from './on-pages.ts';

/* A park that fills with trees, and streets that fill with cars, over a hundred years. Read back from the pages. */

const random = randomWholes(1910n);
/** The first of January of a year of the common calendar, near enough for these tests. */
const inYear = (year: number): ExactDate => ({ day: Math.round((year - 2000) * 365.2425), nanoseconds: 0 });
const dated = (year: number) => ({ date: inYear(year), doubt: { days: 0, nanoseconds: 0 } });

const COMES: readonly ShareByDate[] = [
  { date: dated(1850), share: 0 },
  { date: dated(1900), share: 0.3 },
  { date: dated(1950), share: 1 },
];
const [GOES_FROM, GOES_TO] = [1960, 1990];
const GOES: readonly ShareByDate[] = [
  { date: dated(GOES_FROM), share: 1 },
  { date: dated(GOES_TO), share: 0.25 },
];

/** From one year on some of the streets lead over a bridge, far over the ground. */
const [OPENS, HIGH] = [1925, 120];
const BRIDGE: Bridge = {
  name: 'high bridge',
  along: [
    { at: [-90, 0], height: HIGH },
    { at: [90, 0], height: HIGH },
  ],
  bends: 'sharply',
  width: 12,
  deep: 1,
  heldBy: [],
  standsOn: 'posts',
  apart: 25,
  towers: 'frames',
  look: 'asphalt',
  life: { start: dated(OPENS) },
};

/** How much of a crowd is there in a year, by plain numbers. */
function shareIn(year: number, keys: readonly ShareByDate[]): number {
  const told = keys.map(({ date, share }) => ({ day: (date as { date: ExactDate }).date.day, share }));
  const day = inYear(year).day;
  const next = told.findIndex((key) => key.day > day);
  if (next === 0) return told[0]?.share as number;
  const [before, after] = [told[next < 0 ? told.length - 1 : next - 1], told[next]] as [
    (typeof told)[0],
    (typeof told)[0] | undefined,
  ];
  if (!after) return before.share;
  return before.share + ((after.share - before.share) * (day - before.day)) / (after.day - before.day);
}

/** The town of the first tiny world with these crowds and the one bridge alone. */
function withCrowds(crowds: readonly GroundCrowd[]): World {
  const world = coarser(tinyWorld('one'), 16);
  const parts = world.parts.map((part) => {
    if (part.kind !== 'ground') return part;
    return { ...part, buildings: [], layers: [], bridges: [BRIDGE], crowds };
  });
  return { ...world, parts };
}

const TREES = Array.from({ length: 2400 }, (_, at): Stood => {
  // Each has a place that no other comes near.
  const [column, row] = [at % 48, Math.floor(at / 48)];
  return [column * 8 - 190, row * 7 - 170, random(3, 24), random(2, 9)];
});
const LINES = Array.from({ length: 160 }, (_, at): File => {
  const [from, to] = [random(-200, -40), random(40, 200)];
  const goes = at % 2 === 0;
  return {
    along: [[from, 2 * at - 160] as Offset, [to, 2 * at - 160] as Offset],
    bends: 'sharply',
    aside: [1, -1],
    apart: random(9, 160),
    ...(goes && { speed: 9 }),
    ...(at % 4 > 1 && { there: GOES }),
  };
});

/** The years that these tests look at. */
const YEARS = [1840, 1860, 1885, 1899, 1905, 1920, 1935, 1949, 1955, 1970, 1980, 2001];

let whole: Cooked;
let rows: RowOnPage[];

beforeAll(async () => {
  whole = await cooked(
    withCrowds([
      { name: 'park', look: 'broadleaf', there: COMES, groups: [{ stand: TREES }] },
      { name: 'cars', look: 'car', there: COMES, groups: LINES },
    ]),
  );
  const [laid] = laidIn(whole.block);
  if (!laid) throw new Error('This world has no ground.');
  rows = (await rowsOnPages(whole, laid.middle, laid.radius)).filter(({ isCrowd }) => isCrowd);
}, 120_000);

const isThere = ({ from, to }: RowOnPage, date: ExactDate) => {
  return compareDates(from, date) <= 0 && (!to || compareDates(date, to) < 0);
};

/** A row of a page is told on each page that serves its dates. Here each is counted once. */
function rowsIn(year: number, look: string): RowOnPage[] {
  const date = inYear(year);
  const own = rows.filter((row) => row.own[0] === numberOfCrowd(look) && isThere(row, date));
  const onePage = new Map(own.map((row) => [wordOf(row), row]));
  return [...onePage.values()];
}

/** The same for each copy of a row: when it is there, where, and what it holds. */
function wordOf({ from, to, at, own, shape }: RowOnPage): string {
  const some = someOfCrowdAt(shape.bytes, shape.begins);
  return JSON.stringify([from, to, at.map((metres) => Math.round(metres * 8)), [...own], some]);
}

describe('a crowd that is there by shares', { timeout: 60_000 }, () => {
  test('has as many trees as its share says, and none of them ever moves or goes while it grows', () => {
    let before = new Set<string>();
    for (const year of YEARS) {
      const places = rowsIn(year, 'broadleaf').flatMap((row) => {
        const some = someOfCrowdAt(row.shape.bytes, row.shape.begins);
        if ('files' in some) throw new Error('A tree goes nowhere.');
        return some.map(({ at: [right, further], high }) => {
          const [east, north] = row.ahead;
          const place = [
            row.at[0] + right * north + further * east,
            row.at[1] - right * east + further * north,
          ];
          return `${place.map((metres) => Math.round(metres / 3.5)).join()} ${Math.round(high)}`;
        });
      });
      const now = new Set(places);
      expect(now.size).toBe(places.length);
      expect(Math.abs(places.length / TREES.length - shareIn(year, COMES))).toBeLessThan(0.07);
      for (const tree of before) expect(now.has(tree)).toBe(true);
      before = now;
    }
    expect(before.size).toBe(TREES.length);
  });

  test('has as many cars as its share says, each always in its own place in the file', () => {
    const counts = YEARS.map((year) => {
      const stretches = rowsIn(year, 'car').map((row) => ({
        out: row.own[1] as number,
        some: someOfCrowdAt(row.shape.bytes, row.shape.begins) as Stretch,
      }));
      // All stretches of a line leave out the same of every four.
      const lines = Map.groupBy(stretches, ({ some }) =>
        JSON.stringify([some.long, some.chance, some.rounds]),
      );
      let there = 0;
      for (const own of lines.values()) {
        const [{ out, some }] = own as [(typeof own)[0]];
        expect(new Set(own.map(({ out }) => out)).size).toBe(1);
        there += some.files.reduce((sum, { many }, at) => {
          const file = numberOfFile(some.chance, at, many);
          const own = Array.from({ length: many }, (_, one) => Math.floor(out / 2 ** ((one + file) % 4)) % 2);
          return sum + own.filter((isOut) => isOut === 0).length;
        }, 0);
      }
      return there;
    });
    // A line that says so itself does not go by its crowd.
    const [byCrowd, byItself] = [LINES.filter(({ there }) => !there), LINES.filter(({ there }) => there)].map(
      (files) =>
        files.reduce((sum, { along, apart, aside }) => sum + (aside.length * lengthOfLine(along)) / apart, 0),
    ) as [number, number];
    for (const [at, year] of YEARS.entries()) {
      const told = byCrowd * shareIn(year, COMES) + byItself * shareIn(year, GOES);
      expect(Math.abs((counts[at] as number) - told) / (byCrowd + byItself)).toBeLessThan(0.05);
    }
  });

  test('goes over a bridge from the day on which that opens, as many of it as are there', () => {
    let [under, over] = [0, 0];
    for (const year of [...YEARS, OPENS - 1, OPENS + 1]) {
      // The middle of the bridge, and the streets that run along it there.
      const near = rowsIn(year, 'car').filter(({ at: [x, y] }) => Math.abs(x) < 60 && Math.abs(y) < 5);
      for (const { height } of near) {
        if (year < OPENS) expect(height).toBeLessThan(HIGH - 40);
        else expect(height).toBeCloseTo(HIGH, 0);
      }
      if (year < OPENS) under += near.length;
      else over += near.length;
      // Nobody is lifted who goes along no bridge.
      const beside = rowsIn(year, 'car').filter(({ at: [, y] }) => Math.abs(y) > 10);
      for (const { height } of beside) expect(height).toBeLessThan(HIGH - 40);
    }
    expect(Math.min(under, over)).toBeGreaterThan(20);
  });

  test('lasts at speed for as long as the whole of its crowd, and not as one quarter of it does', () => {
    const inParts = rows.filter(({ to }) => to !== undefined && compareDates(to, inYear(GOES_FROM)) < 0);
    expect(inParts.length).toBeGreaterThan(100);
    for (const { own, from, to } of inParts) {
      // The row begins 27 bytes before those that are left to whoever draws it, and says in its bytes 16 to 19 how long.
      const lasts = new DataView(own.buffer).getFloat32(own.byteOffset - 27 + 16, true);
      const part = ((to as ExactDate).day - from.day) * 86_400;
      expect(lasts).toBeGreaterThan(4 * part);
    }
  });
});
