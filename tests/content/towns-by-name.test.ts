import { expect, test } from 'vitest';
import type { Pair, Place } from '../../contract/places.ts';
import { nameOn, type Thing } from '../../contract/things.ts';
import { isThere } from '../../contract/time/life.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { lookedUp, sheetsOf } from './sheets.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/* The towns that the globe names, each from when to when people lived there together. */

const towns = cosmos.things.filter(({ id }) => id.startsWith(inCosmos('town/')));
const called = (name: string) => towns.find(({ id }) => id === inCosmos(`town/${name}`)) as Thing;
const placeOf = ({ place }: Thing) => (place as Extract<Place, { readonly ground: Pair }>).ground;
const thereIn = (year: number) => towns.filter(({ life }) => isThere(dateOf(`${year}`), life));

test('each of them stands on dry land, and a port at the edge of it', () => {
  const sheets = sheetsOf('earth', 4);
  expect(towns.length).toBeGreaterThan(40);
  const inTheSea = towns.filter((town) => {
    const [, , , land = 0] = lookedUp(sheets, ...placeOf(town), 1);
    return land < 255 / 4;
  });
  expect(inTheSea.map(({ id }) => id)).toEqual([]);
});

test('there is one on every date since the first village, and never more than a picture can name', () => {
  for (let year = -9000; year <= 2026; year += 50) {
    const there = thereIn(year);
    expect(there.length, `${year}`).toBeGreaterThan(0);
    expect(there.length, `${year}`).toBeLessThan(limits.pictures.names.atMost);
  }
});

test('the first towns are where the first farmers were, and the others come after them', () => {
  const east = (year: number) => thereIn(year).map((town) => placeOf(town)[0]);
  expect(east(-6500).every((longitude) => longitude > 20 && longitude < 50)).toBe(true);
  // By 2500 BC there are some on the Indus and in Peru as well.
  expect(east(-2500).some((longitude) => longitude > 65)).toBe(true);
  expect(east(-2500).some((longitude) => longitude < -70)).toBe(true);
});

test('one that changed its name goes by the name of the date', () => {
  const names = [100, 1000, 2000].map((year) => nameOn(dateOf(`${year}`), called('constantinople').names));
  expect(names).toEqual(['Byzantium', 'Constantinople', 'Istanbul']);
});
