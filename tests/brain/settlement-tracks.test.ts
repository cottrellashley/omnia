import { expect, test } from 'vitest';
import { directionOf } from '../../contract/directions.ts';
import type { Pair } from '../../contract/places.ts';
import { reachIn, settledNear, townsLaidIn, townsLaidOut } from '../../contract/settled.ts';
import { dateOfYear } from '../../contract/time/years.ts';
import { settlementsNear } from '../../engine/brain/settlements.ts';
import { asHere } from '../../kit/templates/typical/town/near.ts';
import { reachOn, whenWithin } from '../../kit/templates/typical/town/town.ts';

const place: Pair = [5, 31];
const radius = 6_000_000;
const zero = -700_000;

function page(years: number[], reaches: number[]) {
  const { words, bytes } = townsLaidOut(
    { years, parts: ['district'] },
    [{ at: place, reaches }],
    Uint8Array.of(1, 1),
  );
  const { value, fault } = townsLaidIn(words, new Uint8Array(bytes.flatMap((chunk) => [...chunk])));
  if (!value) throw new Error(fault);
  return value;
}

test('adding and removing a survey changes the same extent above the town and in its streets', () => {
  const original = () => page([0, 1600, 3200, 4800], [400, 800, 1600, 3200]);
  const current = page([0, 1600, 2400, 3200, 4800], [400, 800, 3200, 1600, 3200]);
  const read = (records: ReturnType<typeof page>) => {
    const town = settledNear(records, radius, place, 1000)[0];
    if (!town) throw new Error('Missing town.');
    const ground = asHere(town, { dayOf: (year) => dateOfYear(year, zero).day });
    const values = [3600, 2000, 2400, 2800, 800, 1600, 3200, 4800, 2000].map((year) => {
      const date = dateOfYear(year, zero);
      const nearby = reachOn(ground, date.day);
      // Each 400-year period contains a whole number of days. These points
      // compare the two clocks without rounding partial days at a year boundary.
      expect(reachIn(town, year)).toBe(nearby);
      for (const width of [32000, 14000, 8000, 32000]) {
        const above = settlementsNear(records, directionOf(place), radius, zero, date, width);
        expect(above?.towns[0]?.reach).toBe(nearby);
      }
      return nearby;
    });
    for (const { year, reach } of town.grew) expect(reachIn(town, year)).toBe(reach);
    // Dates for streets and plots use the inverse of this same straight track.
    const crossings = whenWithin(ground, 2000);
    expect(crossings).toHaveLength(records === current ? 2 : 1);
    for (const { from, to } of crossings) {
      expect(reachOn(ground, from)).toBeCloseTo(2000, 8);
      if (Number.isFinite(to)) expect(reachOn(ground, to)).toBeCloseTo(2000, 8);
    }
    return values;
  };
  const before = read(original());
  const revised = read(current);
  for (const i of [1, 2, 3, 8]) expect(revised[i]).toBeGreaterThan(before[i] as number);
  for (const i of [0, 4, 5, 6, 7]) expect(revised[i]).toBe(before[i]);
  expect(read(original())).toEqual(before);
});
