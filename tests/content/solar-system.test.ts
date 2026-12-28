import { expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { axesOf, between, cosmos, dateOf, inCosmos, placeUnder, seen, type Way } from './sky.ts';

/*
 * The recipe of the Solar System, held against the sky: against the elements that its numbers were worked out from, and
 * against days on which anybody could look up, or can look them up now.
 */

const { present } = cosmos.release;

/**
 * E. M. Standish, Approximate Positions of the Planets, table 1, for the years 1800 to 2050. For each planet: the mean
 * distance in astronomical units, the eccentricity, and in degrees the inclination, the mean longitude, the longitude of
 * the nearest point and that of the ascending node. The second row is how much each of them changes in 100 years.
 */
const ELEMENTS = {
  mercury: [
    [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
    [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  ],
  venus: [
    [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
    [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  ],
  earth: [
    [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
    [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  ],
  mars: [
    [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
    [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  ],
  jupiter: [
    [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
    [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  ],
  saturn: [
    [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
    [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  ],
  uranus: [
    [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
    [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  ],
  neptune: [
    [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
    [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
  ],
} as const;

const planets = Object.keys(ELEMENTS) as (keyof typeof ELEMENTS)[];
const ASTRONOMICAL_UNIT = 149_597_870_700;
/** The spring equinox of 2000, as a longitude along the axes of the recipe. */
const EQUINOX = -96.407;

test.each(planets)('%s stands where its elements put it, on any day from 1800 to 2050', (planet) => {
  const isAt = (date: ExactDate, degrees: number, share: number) => {
    const [{ out, distance }, elements] = [seen('sun', planet, date), byElements(planet, date)];
    expect(between(out, elements.way), `${planet} on day ${date.day}`).toBeLessThan(degrees);
    expect(Math.abs(distance / ASTRONOMICAL_UNIT / elements.distance - 1)).toBeLessThan(share);
  };
  isAt(present, 0.02, 0.0001);
  // Every seven years and a little, so each day falls in another part of the year.
  for (let year = 1800, day = 1; year <= 2050; year += 7, day += 10) {
    isAt({ day: dateOf(`${year}-01-01`).day + day, nanoseconds: 0 }, 0.2, 0.002);
  }
});

test('Venus and Mercury stood before the Sun on the days on which people saw them there', () => {
  // By the tables of transits of Fred Espenak, NASA. In the middle of each, so many seconds of arc lay between the two.
  for (const [planet, words, apart] of [
    ['venus', '2004-06-08 08:19', 627],
    ['venus', '2012-06-06 01:28', 553],
    ['mercury', '1973-11-10 10:32', 26],
    ['mercury', '2003-05-07 07:52', 708],
    ['mercury', '2016-05-09 14:57', 319],
    ['mercury', '2019-11-11 15:20', 76],
  ] as const) {
    const [small, sun] = [seen('earth', planet, dateOf(words)), seen('earth', 'sun', dateOf(words))];
    expect(small.distance, words).toBeLessThan(sun.distance);
    expect(Math.abs(between(small.out, sun.out) * 3600 - apart), words).toBeLessThan(60);
  }
});

test('Mars came as near as in no other summer, and Jupiter stood beside Saturn', () => {
  const mars = (words: string) => seen('earth', 'mars', dateOf(words)).distance / 1e9;
  expect(mars('2003-08-27 09:51')).toBeCloseTo(55.76, 1);
  expect(mars('2003-08-20 09:51')).toBeGreaterThan(mars('2003-08-27 09:51'));
  expect(mars('2003-09-03 09:51')).toBeGreaterThan(mars('2003-08-27 09:51'));

  const beside = dateOf('2020-12-21 18:20');
  expect(between(seen('earth', 'jupiter', beside).out, seen('earth', 'saturn', beside).out)).toBeLessThan(
    0.2,
  );
});

test('Pluto comes nearer to the Sun than Neptune, and did so from 1979 to 1999', () => {
  const distance = (planet: string, year: number) => {
    return seen('sun', planet, dateOf(`${year}-09-05`)).distance / ASTRONOMICAL_UNIT;
  };
  for (const year of [1981, 1989, 1997])
    expect(distance('pluto', year)).toBeLessThan(distance('neptune', year));
  for (const year of [1970, 1977, 2001, 2026]) {
    expect(distance('pluto', year)).toBeGreaterThan(distance('neptune', year));
  }
  expect(distance('pluto', 1989)).toBeCloseTo(29.66, 2);
});

test('the seasons of the planets begin on their days', () => {
  // Where the Sun stands overhead. For Mars by the calendar of the Planetary Society, Saturn by the mission Cassini.
  for (const [planet, words, latitude] of [
    ['mars', '2024-11-12', 0],
    ['mars', '2025-05-29', 25.2],
    ['mars', '2025-11-29', 0],
    ['mars', '2026-04-25', -25.2],
    ['saturn', '2009-08-11', 0],
    ['saturn', '2025-05-06', 0],
    ['uranus', '2007-12-07', 0],
  ] as const) {
    expect(Math.abs(placeUnder(planet, 'sun', dateOf(`${words} 12:00`))[1] - latitude), words).toBeLessThan(
      0.2,
    );
  }
});

test('Mercury has the Sun over one of the same two places whenever it is nearest to it', () => {
  const sides = [0, 1, 2, 3].map((rounds) => {
    const date = dateOf('2026-11-10 08:31');
    const [longitude] = placeUnder('mercury', 'sun', {
      ...date,
      day: date.day - Math.round(rounds * 87.9693),
    });
    return Math.abs(longitude);
  });
  for (const [round, side] of sides.entries()) expect(Math.abs(side - (round % 2 ? 0 : 180))).toBeLessThan(4);
});

test('the Sun stands over the tropics on the longest days, and over the equator as spring and autumn begin', () => {
  // By the formula of the Astronomical Almanac, for days of 2026. In February a sundial runs 14 minutes behind the clock,
  // and early in November 16 minutes ahead of it.
  expectSunOver('2026-12-21 12:00', [-0.48, -23.43]);
  expectSunOver('2026-06-21 12:00', [0.46, 23.44]);
  expectSunOver('2026-06-21 17:00', [-74.53, 23.43]);
  expectSunOver('2026-03-20 14:46', [-39.64, 0]);
  expectSunOver('2026-09-23 00:05', [176.88, 0]);
  expectSunOver('2026-02-11 12:00', [3.55, -13.92]);
  expectSunOver('2026-11-03 12:00', [-4.11, -15.15]);
});

test('the Moon is full and new when it was, and always shows the Earth one face', () => {
  // The full moon of 24 December 2026, and the new moon in which the Sun went dark over Spain on 12 August 2026.
  const full = dateOf('2026-12-24 01:28');
  expect(between(seen('earth', 'moon', full).out, seen('earth', 'sun', full).out)).toBeGreaterThan(170);
  const dark = dateOf('2026-08-12 17:46');
  expect(between(seen('earth', 'moon', dark).out, seen('earth', 'sun', dark).out)).toBeLessThan(14);

  for (const day of [-800_000, -36_525, 0, 5_000.3, present.day]) {
    const date = { day: Math.floor(day), nanoseconds: 0 };
    const [longitude, latitude] = placeUnder('moon', 'earth', date);
    expect(Math.abs(longitude)).toBeLessThan(0.5);
    expect(Math.abs(latitude)).toBeLessThan(7);
  }
});

test('each large moon turns one face to its planet, and goes round over its equator', () => {
  const moons = cosmos.things.filter(({ parent, id, place }) => {
    // A town belongs to its planet as well, and lies on the ground.
    if (place === undefined || !('orbit' in place) || id === 'block:cosmos/moon') return false;
    return planets.some((planet) => parent === `block:cosmos/${planet}`);
  });
  expect(moons).toHaveLength(19);
  for (const { id, parent } of moons) {
    const [moon, planet] = [id, parent].map((id) => String(id).replace('block:cosmos/', '')) as [
      string,
      string,
    ];
    const [longitude, latitude] = placeUnder(moon, planet, present);
    expect(Math.hypot(longitude, latitude), moon).toBeLessThan(0.05);
    const [[, , up], [, , above]] = [axesOf(id), axesOf(parent as Id)];
    if (moon !== 'triton' && moon !== 'iapetus') expect(between(up, above), moon).toBeLessThan(5);
  }
  // The one large moon that goes round against the turning of its planet.
  const [[, , triton], [, , neptune]] = [axesOf(inCosmos('triton')), axesOf(inCosmos('neptune'))];
  expect(between(triton, neptune)).toBeCloseTo(157, 0);
});

function onCircle(degrees: number): readonly [sine: number, cosine: number] {
  return [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)];
}

/** Which way the elements put a planet from the Sun, and how far, in astronomical units. */
function byElements(
  planet: keyof typeof ELEMENTS,
  { day, nanoseconds }: ExactDate,
): { readonly way: Way; readonly distance: number } {
  const [first, changes] = ELEMENTS[planet];
  const centuries = (day + nanoseconds / 8.64e13 - 0.5) / 36_525;
  const at = (which: 0 | 1 | 2 | 3 | 4 | 5) => first[which] + centuries * changes[which];
  const [stretch, nearest, node] = [at(1), at(4), at(5)];
  const gone = fromNearest(at(3) - nearest, stretch);
  const [sine, cosine] = onCircle(nearest + gone - node);
  const [rise, level] = onCircle(at(2));
  const [nodeY, nodeX] = onCircle(node + EQUINOX);
  return {
    way: [nodeX * cosine - nodeY * sine * level, nodeY * cosine + nodeX * sine * level, sine * rise],
    distance: (at(0) * (1 - stretch ** 2)) / (1 + stretch * onCircle(gone)[1]),
  };
}

/** How far a planet has gone from the point nearest to the Sun, from how far it would have at one speed (Kepler). */
function fromNearest(evenly: number, eccentricity: number): number {
  const mean = (evenly * Math.PI) / 180;
  let angle = mean;
  for (let step = 0; step < 60; step += 1) angle = mean + eccentricity * Math.sin(angle);
  const half = Math.sqrt((1 + eccentricity) / (1 - eccentricity)) * Math.tan(angle / 2);
  return (2 * Math.atan(half) * 180) / Math.PI;
}

function expectSunOver(words: string, [longitude, latitude]: readonly [number, number]): void {
  const [east, north] = placeUnder('earth', 'sun', dateOf(words));
  expect(Math.abs(east - longitude), `${words}: ${east}`).toBeLessThan(0.1);
  expect(Math.abs(north - latitude), `${words}: ${north}`).toBeLessThan(0.1);
}
