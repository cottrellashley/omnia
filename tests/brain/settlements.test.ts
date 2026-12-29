import { expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { settledNear, type TownInTable, townsLaidIn, townsLaidOut } from '../../contract/settled.ts';
import { dateOfYear } from '../../contract/time/years.ts';
import { settlementsNear } from '../../engine/brain/settlements.ts';
import { Rows } from '../../engine/plan/rows.ts';
import { putSettlements } from '../../engine/stages/surface/settlements.ts';
import { asHere } from '../../kit/templates/typical/town/near.ts';
import { reachOn } from '../../kit/templates/typical/town/town.ts';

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
