import { expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { axesOf, between, cosmos, dateOf, inCosmos, placeUnder, seen } from './sky.ts';

/*
 * The recipe of the Solar System, held against the sky: against the elements that its numbers were worked out from, and
 * against days on which anybody could see where the Sun and the Moon stood.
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

test.each(planets)('%s stands where its elements put it at the present, at its mean distance', (planet) => {
  const [first, changes] = ELEMENTS[planet];
  const centuries = (present.day - 0.5) / 36_525;
  const at = (which: 0 | 1 | 2 | 3 | 4 | 5) => first[which] + centuries * changes[which];
  const [nearest, node] = [at(4), at(5)];
  const [sine, cosine] = onCircle(nearest + fromNearest(at(3) - nearest, at(1)) - node);
  const [rise, level] = onCircle(at(2));
  const [nodeY, nodeX] = onCircle(node + EQUINOX);
  const way = [
    nodeX * cosine - nodeY * sine * level,
    nodeY * cosine + nodeX * sine * level,
    sine * rise,
  ] as const;

  const { out, distance } = seen('sun', planet, present);
  expect(between(out, way)).toBeLessThan(0.02);
  expect(distance / ASTRONOMICAL_UNIT / at(0)).toBeCloseTo(1, 3);
});

test('the Sun stands over the tropics on the longest days, and over the equator between them', () => {
  // The hours are those of 2026. A circle in place of an ellipse is a day or two out between them.
  expectSunOver('2026-12-21 12:00', [0, -23.4], 0.5);
  expectSunOver('2026-06-21 12:00', [0, 23.4], 0.6);
  expectSunOver('2026-06-21 17:00', [-75, 23.4], 0.6);
  expectSunOver('2026-12-31 12:00', [0, -23.1], 1);
  expectSunOver('2026-03-20 15:00', [-45, 0], 2.5);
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

/** How far a planet has gone from the point nearest to the Sun, from how far it would have at one speed (Kepler). */
function fromNearest(evenly: number, eccentricity: number): number {
  const mean = (evenly * Math.PI) / 180;
  let angle = mean;
  for (let step = 0; step < 60; step += 1) angle = mean + eccentricity * Math.sin(angle);
  const half = Math.sqrt((1 + eccentricity) / (1 - eccentricity)) * Math.tan(angle / 2);
  return (2 * Math.atan(half) * 180) / Math.PI;
}

function expectSunOver(
  words: string,
  [longitude, latitude]: readonly [number, number],
  within: number,
): void {
  const [east, north] = placeUnder('earth', 'sun', dateOf(words));
  expect(Math.abs(east - longitude), `${words}: ${east}`).toBeLessThan(within + 1);
  expect(Math.abs(north - latitude), `${words}: ${north}`).toBeLessThan(within);
}
