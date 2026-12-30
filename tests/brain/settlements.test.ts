import { expect, test } from 'vitest';
import { cross, directionOf, dot } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { settledNear, type TownInTable, townsLaidIn, townsLaidOut } from '../../contract/settled.ts';
import { dateOfYear } from '../../contract/time/years.ts';
import { QUARTER, type TownPlan, type TypicalHouse } from '../../contract/towns.ts';
import { settlementsNear } from '../../engine/brain/settlements.ts';
import { Rows } from '../../engine/plan/rows.ts';
import { putSettlements, streetNetOf } from '../../engine/stages/surface/settlements.ts';
import { asHere } from '../../kit/templates/typical/town/near.ts';
import { laidOut } from '../../kit/templates/typical/town/plan.ts';
import { reachOn, townOf } from '../../kit/templates/typical/town/town.ts';

const radius = 6_100_000;
const zero = -100000;
function ledger(rows: readonly TownInTable[]) {
  const { words, bytes } = townsLaidOut(
    { years: [500, 1200, 1600, 2000], parts: ['one'] },
    rows,
    new Uint8Array([1, 1]),
  );
  const { value, fault } = townsLaidIn(words, new Uint8Array(bytes.flatMap((p) => [...p])));
  if (!value) throw new Error(fault);
  return value;
}
const location: Pair = [179.99, 42];
const records = ledger([{ at: location, reaches: [0, 700, 9400, 0] }]);
function shown(year: number, width = 30_000, at: Pair = location) {
  return settlementsNear(records, directionOf(at), radius, zero, dateOfYear(year, zero), width);
}

test('one settlement keeps the street generator’s reach across dates and the date line', () => {
  const town = settledNear(records, radius, location, 1000)[0];
  if (!town) throw new Error('Missing town');
  const ground = asHere(town, { climate: undefined, dayOf: (y) => dateOfYear(y, zero).day });
  for (const year of [1200, 1370, 1500, 1600, 1680, 1900]) {
    const first = shown(year);
    const extent = reachOn(ground, dateOfYear(year, zero).day);
    expect(first?.towns[0]?.reach).toBe(extent);
    expect(shown(year, 15_000, [-179.99, 42])?.towns).toEqual(first?.towns);
    expect(shown(year, 30000, [0, 30])).toBeUndefined();
    expect(shown(2000)).toBeUndefined();
    expect(shown(year)).toEqual(first);
  }
  expect(shown(100)).toBeUndefined();
  expect(shown(1600, 3000)).toBeUndefined();
  expect(shown(1600, 200_000)).toBeUndefined();
  expect(shown(1600, 8000)?.towns[0]?.weight).toBeLessThan(1);
});

test('a dense district has a bounded list and one bit per occupant of a search cell', () => {
  const records = ledger(
    Array.from({ length: 100 }, (_, i) => ({ at: [0.001 * i, 0], reaches: [1000, 1000, 1000, 1000] })),
  );
  const wash = settlementsNear(records, [1, 0, 0], radius, zero, dateOfYear(1900, zero), 24000);
  if (!wash) throw new Error('Lost a dense town.');
  expect(wash.towns).toHaveLength(32);
  const rows = new Rows(1024, 1);
  const before = rows.add(12);
  if (before === undefined) throw new Error('Missing map.');
  rows.whole(before, 1024);
  expect(putSettlements(rows, wash)).toBe(13);
  expect(rows.written[0]).toBe(1024);
  expect(rows.count).toBe(12 + 8 + 16 * 16 + 32 * 12);
  const mask = rows.written[12 + 8 + 8 * 16 + 8] ?? 0;
  expect(mask >>> 0).toBe(0xffffffff);
  const count = rows.count;
  expect(putSettlements(rows, wash)).toBe(0);
  expect(rows.count).toBe(count);
});

test('panning between two overlapping towns keeps the same ordering at an equal weight', () => {
  const pair = ledger([-0.01, 0.01].map((x) => ({ at: [x, 0], reaches: [9000, 9000, 9000, 9000] })));
  const from = (x: number) =>
    settlementsNear(pair, directionOf([x, 0]), radius, zero, dateOfYear(1600, zero), 24000)?.towns;
  expect(from(-0.0001)).toHaveLength(2);
  expect(from(0.0001)).toEqual(from(-0.0001));
});

test('the wash keeps the regional roof colours as generations of houses overlap, in either direction', () => {
  const [town] = settledNear(records, radius, location, 100);
  if (!town) throw new Error('Missing town');
  const date = (day: number) => ({ date: { day, nanoseconds: 0 }, doubt: { days: 0, nanoseconds: 0 } });
  const house: TypicalHouse = {
    name: 'old',
    style: 'plain',
    outline: 'square',
    stands: 'wall to wall',
    often: 1,
    wide: { least: 8, most: 12 },
    floors: { least: 1, most: 3 },
    lasts: { days: 100, nanoseconds: 0 },
    life: { start: date(-200), end: date(0) },
    roofColours: ['#ff0000', '#000000'],
  };
  const houses: TypicalHouse[] = [
    house,
    { ...house, name: 'new', life: { start: date(0) }, stands: 'free', roofColours: ['#0000ff'] },
    { ...house, name: 'elsewhere', regions: ['two'], roofColours: ['#00ff00'] },
  ];
  const style = { name: 'plain', walls: 'plain', roof: { shape: 'flat', look: 'plain' } } as const;
  const rules = { houses, styles: [style], plans: [] };
  const colour = (day: number, of = town) =>
    streetNetOf(rules, of, undefined, { radius, zero }, day, 9400).roofs;
  const old = colour(-1);
  expect(old?.[0]).toBeCloseTo(255 / Math.SQRT2);
  expect(old?.slice(1)).toEqual([0, 0, 0]);
  expect(colour(50)?.[3]).toBe(0.5);
  expect(colour(100)).toEqual([0, 0, 255, 1]);
  expect(colour(-1, { ...town, chance: 0.11 })).toEqual(old);
  expect(colour(-1)).toEqual(old);
});

test.for([undefined, 31])('the aerial net puts a street corner where the builder does, turn %s', (turned) => {
  const plans: TownPlan[] = [
    {
      name: 'main street',
      often: 1,
      winds: 0,
      square: 22,
      ...(turned !== undefined && { turned }),
      blocks: { long: 120, deep: 60 },
      plots: { least: 8, most: 18 },
      streets: 6,
      mainStreets: 12,
      full: { middle: 1, edge: 0.5 },
    },
  ];
  const [town] = settledNear(records, radius, location, 100);
  if (!town) throw new Error('Missing town');
  const built = townOf(asHere(town, { dayOf: (year) => dateOfYear(year, zero).day }), radius);
  const corner = laidOut(built, plans).quarterAt(2, -1)?.placeOf(0, 0);
  if (!corner) throw new Error('Missing quarter');
  const way = built.wayOf(corner);
  for (const width of [24000, 11000, 7000, 24000]) {
    const wash = settlementsNear(records, way, radius, zero, dateOfYear(1600, zero), width, (one) =>
      streetNetOf(
        { plans, houses: [], styles: [] },
        one,
        undefined,
        { radius, zero },
        dateOfYear(1600, zero).day,
        9400,
      ),
    );
    if (!wash) throw new Error('Missing town');
    const rows = new Rows(276, 1);
    expect(putSettlements(rows, wash)).toBe(1);
    const row = new Float32Array(rows.written.buffer, 264 * 4);
    const vector = (i: number) => [row[i] ?? 0, row[i + 1] ?? 0, row[i + 2] ?? 0] as const;
    const up = vector(0),
      right = vector(4);
    const delta = [way[0] - up[0], way[1] - up[1], way[2] - up[2]] as const;
    const scale = radius / (QUARTER * dot(up, way));
    const pivot = row[8] ?? 0;
    const offset = (n: number) => (n - 2048) / (8 * QUARTER);
    expect(scale * dot(delta, right) + offset(pivot % 4096)).toBeCloseTo(2, 2);
    expect(scale * dot(delta, cross(up, right)) + offset(Math.floor(pivot / 4096))).toBeCloseTo(-1, 2);
    expect(row[10]).toBe(0x040404);
  }
});

test('survey boundaries travel with the town table without changing any town or cell', () => {
  const wash = shown(1600);
  if (!wash) throw new Error('Missing town.');
  const plain = new Rows(1024, 1),
    framed = new Rows(1024, 1);
  const up = directionOf(location);
  const reserves = [
    { up, halfWidth: 800 },
    { up, halfWidth: 40, strip: { right: [0, 1, 0] as const, halfLength: 300 } },
  ];
  expect(putSettlements(plain, wash)).toBe(1);
  expect(putSettlements(framed, { ...wash, reserves })).toBe(1);
  expect(framed.written.slice(8, 264)).toEqual(plain.written.slice(8, 264));
  expect(framed.written[264]).toBe(2);
  const words = new Float32Array(framed.written.buffer);
  expect(words[3]).toBeLessThan(0);
  expect(words[268]).toBeCloseTo(800 / QUARTER);
  expect(words[280]).toBeCloseTo(300 / QUARTER);
  expect(framed.written.slice(281)).toEqual(plain.written.slice(264));
});
