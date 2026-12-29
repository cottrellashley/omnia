import { expect, test } from 'vitest';
import { groundBefore, lookedUp, type SpotBefore, sheetsOf } from './sheets.ts';

/*
 * How the Earth looked from 10,000 BC on. Nobody saw that from above, so each spot is worked out. But some of it is known
 * well: where people could walk dry-shod, when the Sahara was green, which lakes are gone and which are new, and who
 * farmed first. East longitude comes first, and then latitude, in degrees.
 */

/** The finest level that tells of the ground before. A pixel of it is 4.9 km wide. */
const LEVEL = 3;
const before = groundBefore('earth', LEVEL);
const today = sheetsOf('earth', LEVEL);
const now = (lon: number, lat: number) => lookedUp(today, lon, lat, 2);

type Places = Readonly<Record<string, readonly [lon: number, lat: number, from: number, to: number]>>;

type What = 'shoreCame' | 'coloursCame';

/** Whether the shore of a spot, or its colours, came to what they are now within some years. */
function cameWithin(what: What, spot: SpotBefore, from: number, to: number, name: string): void {
  expect(spot[what], name).toBeGreaterThanOrEqual(from);
  expect(spot[what], name).toBeLessThanOrEqual(to);
}

test('the Sahara was green, and turned to sand between 5000 and 2000 BC', () => {
  const places: Places = {
    Mali: [0, 20, -5000, -2000],
    Niger: [5, 20, -5000, -2000],
    Libya: [12, 24, -5500, -2500],
  };
  for (const [name, [lon, lat, from, to]] of Object.entries(places)) {
    const spot = before(lon, lat);
    cameWithin('coloursCame', spot, from, to, name);
    // Sand is a quarter redder than it is green. Grass that is green for half the year is as much the one as the other.
    const redness = ([red = 0, green = 0]: readonly number[]) => red / green;
    expect(redness(spot.colour), name).toBeLessThan(1.12);
    expect(redness(now(lon, lat)), name).toBeGreaterThan(1.2);
  }
});

test('lakes were there that are gone, and lakes are there that were not', () => {
  const gone: Places = {
    'the great lake of the Chad': [17, 16.5, -4000, 0],
    'the Aral Sea': [60, 45, 1975, 2015],
  };
  for (const [name, [lon, lat, from, to]] of Object.entries(gone)) {
    expect(before(lon, lat).isLand, name).toBe(false);
    expect(now(lon, lat)[3], name).toBeGreaterThan(127.5);
    cameWithin('shoreCame', before(lon, lat), from, to, name);
  }
  const dammed: Places = { Kariba: [28, -17, 1940, 1995], 'Lake Mead': [-114.35, 36.12, 1910, 1965] };
  for (const [name, [lon, lat, from, to]] of Object.entries(dammed)) {
    expect(before(lon, lat).isLand, name).toBe(true);
    cameWithin('shoreCame', before(lon, lat), from, to, name);
  }
});

test('people could walk to Britain, to Alaska and to Borneo until the sea came', () => {
  const places: Places = {
    'the Dogger Bank': [2.5, 54.6, -9000, -6000],
    'the Bering Strait': [-170, 62, -10_000, -8000],
    'the south of the Chinese Sea': [105, 2, -10_000, -8500],
    'the Persian Gulf': [52, 26.5, -10_000, -8500],
  };
  for (const [name, [lon, lat, from, to]] of Object.entries(places)) {
    expect(before(lon, lat).isLand, name).toBe(true);
    expect(now(lon, lat)[3], name).toBeLessThan(127.5);
    cameWithin('shoreCame', before(lon, lat), from, to, name);
  }
});

test('fields came to China first, then to France, and then to Iowa and the Pampa', () => {
  const fields: Places = {
    'the north of China': [115, 36, -4000, 1000],
    'the land round Paris': [2.5, 48.5, 0, 1500],
    Iowa: [-93.5, 42, 1840, 1920],
    'the Pampa': [-61, -35, 1850, 1960],
  };
  for (const [name, [lon, lat, from, to]] of Object.entries(fields)) {
    expect(before(lon, lat).isLand, name).toBe(true);
    cameWithin('coloursCame', before(lon, lat), from, to, name);
  }
});

test('the sea came to a coast long before the fields behind it', () => {
  const places: Places = {
    Brooklyn: [-73.95, 40.6, 1600, 1950],
    'the coast by Boston': [-70.95, 42.25, 1600, 1950],
  };
  for (const [name, [lon, lat, from, to]] of Object.entries(places)) {
    const spot = before(lon, lat);
    cameWithin('coloursCame', spot, from, to, name);
    cameWithin('shoreCame', spot, -10_000, -3500, name);
  }
});

test('what people and the sea left alone has always looked as it does now', () => {
  const places = {
    'the Amazon': [-63, -4],
    'the Congo': [22, 0],
    'the ice of Greenland': [-41, 73],
    'Lake Victoria': [33, -1.2],
    'Lake Superior': [-88, 47.7],
    'the Caspian Sea': [51, 42],
    'the middle of the Atlantic': [-40, 30],
  };
  for (const [name, [lon = 0, lat = 0]] of Object.entries(places)) {
    const { shoreCame, coloursCame } = before(lon, lat);
    expect([shoreCame, coloursCame], name).toEqual([undefined, undefined]);
  }
});
