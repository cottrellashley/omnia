import { expect, test } from 'vitest';
import type { MapKey, MapLayer, MapOnGlobe } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import { timesRound } from '../../contract/shapes.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { cornersOf, onTheirWay, toDirection } from '../oracles/distances.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { inOne } from '../oracles/time.ts';
import { randomWholes } from '../random.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

/*
 * The ice of the Earth through its ages, held against what anybody can look up: how far it came, what it left bare, and
 * where the sea fell dry.
 */

const EARTH = inCosmos('earth');

const mapsOfEarth = cosmos.parts.filter(
  (part): part is MapOnGlobe => part.kind === 'map on a globe' && part.of === EARTH,
);

/** The layers of a sort that last on a date, by what their map is called. */
function layersOn(date: ExactDate, isMeant: (layer: MapLayer, map: MapOnGlobe) => boolean): MapLayer[] {
  const now = inOne(date);
  return mapsOfEarth.flatMap((map) => {
    const { start, end } = map.life ?? cosmos.things.find(({ id }) => id === EARTH)?.life ?? {};
    const lasts = start && inOne(start.date) <= now && (!end || now < inOne(end.date));
    return lasts ? map.layers.filter((layer) => isMeant(layer, map)) : [];
  });
}

/** Whether something of these layers covers a place on a date. The place is one of that date, and not of today. */
function covers(layers: readonly MapLayer[], place: Direction, date: ExactDate): boolean {
  const now = inOne(date);
  return layers.some(({ keys, change }) => {
    const at = keys.findLastIndex((key) => !key.date || inOne(key.date.date) <= now);
    const [key, next] = [keys[at], keys[at + 1]];
    if (!key) return false;
    const share = change === 'grows' && key.date && next?.date ? gone(key, next, now) : 0;
    return key.shapes.some(({ outline, plate = 'none' }, which) => {
      const [here, there] = [outline, next?.shapes[which]?.outline ?? outline].map(cornersOf);
      const corners = share > 0 ? onTheirWay(here as Direction[], there as Direction[], share) : here;
      // An outline that has shrunk to one point covers nothing.
      return timesRound(underPlate(corners as Direction[], plate, date), place) !== 0;
    });
  });
}

function gone(key: MapKey, next: MapKey, now: bigint): number {
  const [from, to] = [key, next].map(({ date }) => inOne((date as { date: ExactDate }).date)) as [
    bigint,
    bigint,
  ];
  return Number(((now - from) * 1_000_000n) / (to - from)) / 1_000_000;
}

function underPlate(corners: readonly Direction[], plate: string, date: ExactDate): readonly Direction[] {
  if (plate === 'none') return corners;
  return corners.map((corner) => {
    const [x, y, z] = corner;
    const place: Pair = [(Math.atan2(y, x) * 180) / Math.PI, (Math.asin(z) * 180) / Math.PI];
    return toDirection(inDegrees(carried(cosmos, EARTH, side(place), plate, date)));
  });
}

/** Whether a place lies under ice in a year. */
function underIce(place: Pair, year: number): boolean {
  const date = dateOf(`${year}`);
  return covers(
    layersOn(date, ({ look }) => look === 'ice'),
    toDirection(place),
    date,
  );
}

/** Whether the sea has left a place dry in a year that lies under it today. */
function fellDry(place: Pair, year: number): boolean {
  const date = dateOf(`${year}`);
  const layers = layersOn(date, (_, { name }) => name === 'land that the sea gave up');
  return covers(layers, toDirection(place), date);
}

const PLACES = {
  'New York': [-74, 40.72],
  Montreal: [-73.6, 45.5],
  Washington: [-77, 38.9],
  Stockholm: [18.1, 59.3],
  Edinburgh: [-3.2, 55.95],
  Moscow: [37.6, 55.75],
  Paris: [2.35, 48.85],
} as const satisfies Readonly<Record<string, Pair>>;

test('26,500 years ago the ice came as far as New York, and not to Washington or Paris', () => {
  const year = -24_500;
  expect(underIce(PLACES.Montreal, year)).toBe(true);
  expect(underIce(PLACES.Stockholm, year)).toBe(true);
  expect(underIce(PLACES.Edinburgh, year)).toBe(true);
  // Its edge lay on Staten Island. The outlines are drawn 40 km broad at best.
  expect(underIce([-74, 41.6], year)).toBe(true);
  expect(underIce([-74, 39.8], year)).toBe(false);
  expect(underIce(PLACES.Washington, year)).toBe(false);
  expect(underIce(PLACES.Paris, year)).toBe(false);
});

test('142,000 years ago the ice lay over Moscow, and 26,500 years ago it did not', () => {
  expect(underIce(PLACES.Moscow, -140_000)).toBe(true);
  expect(underIce(PLACES.Moscow, -24_500)).toBe(false);
});

test('between two ice ages the ice is gone from America and Europe', () => {
  for (const year of [-121_000, -6500]) {
    for (const name of ['Montreal', 'Stockholm', 'Edinburgh', 'Moscow'] as const) {
      expect(underIce(PLACES[name], year), `${name} in ${year}`).toBe(false);
    }
  }
});

test('while the ice stood at its most, people could walk from Asia to America and from Denmark to England', () => {
  // The middle of the land that lay south of the strait, and the Dogger Bank.
  const [beringia, doggerland]: [Pair, Pair] = [
    [-169, 61],
    [2.5, 54.7],
  ];
  expect(fellDry(beringia, -20_000)).toBe(true);
  expect(fellDry(doggerland, -20_000)).toBe(true);
  expect(fellDry(beringia, -6100)).toBe(false);
  expect(fellDry(doggerland, -6100)).toBe(false);
});

test('the ice of Antarctica comes 34 million years ago, and since 14 million years ago it covers the pole', () => {
  const [pole, west]: [Pair, Pair] = [
    [90, -85],
    [-110, -80],
  ];
  expect(underIce(pole, -40_000_000)).toBe(false);
  expect(underIce(pole, -33_000_000)).toBe(true);
  for (const year of [-14_000_000, -3_000_000, -100_000, -6500]) {
    expect(underIce(pole, year), `${year}`).toBe(true);
    expect(underIce(west, year), `${year}`).toBe(true);
  }
});

test('three times the whole Earth is under ice, from pole to pole and with no gap, and between them none of it is', () => {
  const random = randomWholes(717n);
  const places = Array.from({ length: 300 }, (): Pair => {
    const sine = random(0, 20_001) / 10_000 - 1;
    return [random(0, 360_000) / 1000 - 180, (Math.asin(sine) * 180) / Math.PI];
  });
  // Where the caps meet the belts along the equator, and where the ends of the belts meet.
  const seams = [-180, -95, -94.9, -85, 0, 85, 90, 95, 179.9].flatMap((longitude): Pair[] => {
    return [-4.1, -4, -2, -1.5, 0, 1.4, 1.6, 3.9, 4.1].map((latitude) => [longitude, latitude]);
  });
  for (const year of [-2_440_000_000, -690_000_000, -638_000_000]) {
    const bare = [...places, ...seams].filter((place) => !underIce(place, year));
    expect(bare, `${year}`).toEqual([]);
  }
  for (const year of [-2_000_000_000, -800_000_000, -654_000_000, -610_000_000, -200_000_000]) {
    expect(
      places.filter((place) => underIce(place, year)),
      `${year}`,
    ).toEqual([]);
  }
});

test('ice of old comes from the south pole alone, and leaves the north and the middle of the Earth free', () => {
  for (const year of [-444_000_000, -299_000_000]) {
    expect(underIce([0, -89], year), `${year}`).toBe(true);
    expect(underIce([120, -60], year), `${year}`).toBe(true);
    for (const latitude of [-20, 0, 40, 89]) expect(underIce([30, latitude], year)).toBe(false);
  }
});
