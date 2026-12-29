import { describe, expect, test } from 'vitest';
import type { Catalogue, ListedLight } from '../../contract/catalogues.ts';
import {
  axesOf,
  between,
  cosmos,
  crossed,
  dateOf,
  dotOf,
  inCosmos,
  inSolarSystem,
  seen,
  sky,
  type Way,
} from './sky.ts';

/* The stars of our night sky that stand in a list, held against the sky as it is seen from the Earth. */

const LIGHT_YEAR = 9.4607304725808e15;
/** The mean distance of the Earth from the Sun, in metres, and all the light of the Sun, in watts. */
const [UNIT, SUN] = [1.495978707e11, 3.828e26];

const turned = (hours: number, minutes: number) => 15 * (hours + minutes / 60);
const above = (degrees: number, minutes: number) => degrees + minutes / 60;
const below = (degrees: number, minutes: number) => -above(degrees, minutes);

type Known = readonly [round: number, north: number, looks: number, far?: number];

/**
 * Where a star stands in the sky of the year 2000: how far round the sky from where the Sun stands at the start of spring,
 * and how far north of the line right over the equator, in degrees. Then how bright it looks, and how far off it is, in
 * light-years. Two that stand side by side count as one. Brightness and distance are those of
 * https://en.wikipedia.org/wiki/List_of_brightest_stars, read on 29 December 2026.
 */
const PATTERNS: Readonly<Record<string, Readonly<Record<string, Known>>>> = {
  Orion: {
    Betelgeuse: [turned(5, 55.2), above(7, 24.4), 0.5, 640],
    Rigel: [turned(5, 14.5), below(8, 12.1), 0.13, 860],
    Bellatrix: [turned(5, 25.1), above(6, 21.0), 1.64, 250],
    Mintaka: [turned(5, 32.0), below(0, 17.9), 2.23, 900],
    Alnilam: [turned(5, 36.2), below(1, 12.1), 1.69, 1180],
    Alnitak: [turned(5, 40.8), below(1, 56.6), 1.77, 1300],
    Saiph: [turned(5, 47.8), below(9, 40.2), 2.09, 650],
  },
  'the Big Dipper': {
    Dubhe: [turned(11, 3.7), above(61, 45.1), 1.79, 120],
    Merak: [turned(11, 1.8), above(56, 22.9), 2.37, 79],
    Phecda: [turned(11, 53.8), above(53, 41.7), 2.44, 83],
    Megrez: [turned(12, 15.4), above(57, 2.0), 3.31],
    Alioth: [turned(12, 54.0), above(55, 57.6), 1.77, 83],
    Mizar: [turned(13, 23.9), above(54, 55.5), 2.04, 83],
    Alkaid: [turned(13, 47.5), above(49, 18.8), 1.86, 100],
  },
  'the Southern Cross, and the pointers to it': {
    Acrux: [turned(12, 26.6), below(63, 5.9), 0.76, 320],
    Mimosa: [turned(12, 47.7), below(59, 41.3), 1.25, 280],
    Gacrux: [turned(12, 31.2), below(57, 6.8), 1.64, 89],
    Hadar: [turned(14, 3.8), below(60, 22.4), 0.61, 390],
  },
  Cassiopeia: {
    Schedar: [turned(0, 40.5), above(56, 32.2), 2.24, 230],
    Caph: [turned(0, 9.2), above(59, 9.0), 2.28, 54],
    'Gamma Cassiopeiae': [turned(0, 56.7), above(60, 43.0), 2.47],
    Ruchbah: [turned(1, 25.8), above(60, 14.1), 2.68],
    Segin: [turned(1, 54.4), above(63, 40.2), 3.37],
  },
  'the rest of the sky': {
    Polaris: [turned(2, 31.8), above(89, 15.9), 1.98, 430],
    Kochab: [turned(14, 50.7), above(74, 9.3), 2.08, 130],
    Antares: [turned(16, 29.4), below(26, 25.9), 0.96, 550],
    Shaula: [turned(17, 33.6), below(37, 6.2), 1.63, 570],
    Sargas: [turned(17, 37.3), below(42, 59.9), 1.84, 330],
    Spica: [turned(13, 25.2), below(11, 9.7), 0.97, 250],
    Canopus: [turned(6, 24.0), below(52, 41.7), -0.74, 310],
    Deneb: [turned(20, 41.4), above(45, 16.8), 1.25, 2600],
    Sadr: [turned(20, 22.2), above(40, 15.4), 2.23, 1500],
    Adhara: [turned(6, 58.6), below(28, 58.3), 1.5, 430],
    Wezen: [turned(7, 8.4), below(26, 23.6), 1.82, 1800],
    Mirzam: [turned(6, 22.7), below(17, 57.4), 1.98, 500],
    Aludra: [turned(7, 24.1), below(29, 18.2), 2.45, 2000],
    Elnath: [turned(5, 26.3), above(28, 36.4), 1.65, 130],
    Mirfak: [turned(3, 24.3), above(49, 51.7), 1.82, 510],
    Algol: [turned(3, 8.2), above(40, 57.3), 2.12, 93],
    Almach: [turned(2, 3.9), above(42, 19.8), 2.26, 350],
    Mirach: [turned(1, 9.7), above(35, 37.2), 2.07, 200],
    Alpheratz: [turned(0, 8.4), above(29, 5.4), 2.06, 97],
    Scheat: [turned(23, 3.8), above(28, 5.0), 2.42, 200],
    Markab: [turned(23, 4.8), above(15, 12.3), 2.48, 140],
    Enif: [turned(21, 44.2), above(9, 52.5), 2.4, 670],
    Alphard: [turned(9, 27.6), below(8, 39.5), 2.0, 180],
    Hamal: [turned(2, 7.2), above(23, 27.7), 2.0, 66],
    Diphda: [turned(0, 43.6), below(17, 59.2), 2.02, 96],
    Nunki: [turned(18, 55.3), below(26, 17.8), 2.05, 230],
    Menkent: [turned(14, 6.7), below(36, 22.2), 2.06, 59],
    Rasalhague: [turned(17, 34.9), above(12, 33.6), 2.07, 47],
    Denebola: [turned(11, 49.1), above(14, 34.3), 2.11, 36],
    // Newer lists have this pair at 2.08. That of our stars is older, and has it at 2.3.
    Algieba: [turned(10, 20.0), above(19, 50.5), 2.3, 130],
    Naos: [turned(8, 3.6), below(40, 0.2), 2.25, 1080],
    Suhail: [turned(9, 8.0), below(43, 26.0), 2.21, 570],
    Alphecca: [turned(15, 34.7), above(26, 42.9), 2.23, 75],
    Eltanin: [turned(17, 56.6), above(51, 29.3), 2.23, 150],
    Alnair: [turned(22, 8.2), below(46, 57.7), 1.74, 100],
    Peacock: [turned(20, 25.6), below(56, 44.1), 1.94, 180],
    Avior: [turned(8, 22.5), below(59, 30.6), 1.86, 600],
    Atria: [turned(16, 48.7), below(69, 1.7), 1.91, 390],
  },
};

const found = cosmos.parts.find((part): part is Catalogue => part.kind === 'catalogue') as Catalogue;

/** Where each light of the list stands in the sky, how bright it looks, and how many light-years it is off. */
const LIGHTS = found.lights.map((light) => {
  const [x, y, z, , , , watts] = light;
  const far = Math.hypot(x, y, z);
  const looks = -26.74 - 2.5 * Math.log10((watts / SUN) * (UNIT / far) ** 2);
  return { light, toward: inTheSky([x, y, z]), looks, years: far / LIGHT_YEAR };
});

/** A way along the axes of the nearest stars, as one along the axes of the Solar System that is 1 long. */
function inTheSky(way: Way): Way {
  const axes = axesOf(inCosmos('near-stars'));
  const through = [0, 1, 2].map((at) =>
    axes.reduce((sum, axis, side) => sum + (axis[at] as number) * (way[side] as number), 0),
  ) as unknown as Way;
  return inSolarSystem(through);
}

/**
 * The direction of a place in the sky, along the axes of the Solar System. The recipe has the axis of the Earth as it stands
 * today, and in the year of those lists it stood square to where spring starts. That is a seventh of a degree from here.
 */
function directionOf(round: number, north: number): Way {
  const { north: today, spring } = sky();
  const east = unit(crossed(today, spring));
  const up = crossed(spring, east);
  const [a, b] = [round, north].map((angle) => (angle * Math.PI) / 180) as [number, number];
  const [one, other, high] = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
  return spring.map(
    (part, at) => one * part + other * (east[at] as number) + high * (up[at] as number),
  ) as unknown as Way;
}

function unit(way: Way): Way {
  return way.map((part) => part / Math.hypot(...way)) as unknown as Way;
}

/** The lights that stand within so many degrees of a direction, the brightest first. */
function lightsAt(way: Way, within: number) {
  return LIGHTS.filter(({ toward }) => between(toward, way) < within).sort(
    (one, other) => one.looks - other.looks,
  );
}

/** The star that stands at a place in the sky, with all that an eye cannot tell from it. */
function starAt([round, north]: Known) {
  const [first] = lightsAt(directionOf(round, north), 0.05);
  return first ? lightsAt(first.toward, 1 / 60) : [];
}

/** How bright several lights look together. */
function together(lights: readonly { readonly looks: number }[]): number {
  return -2.5 * Math.log10(lights.reduce((sum, { looks }) => sum + 10 ** (-0.4 * looks), 0));
}

describe.each(Object.entries(PATTERNS))('%s', (_, stars) => {
  test.each(Object.entries(stars))('%s stands where it does, and looks as bright', (_, known) => {
    const there = starAt(known);
    expect(there.length).toBeGreaterThan(0);
    expect(Math.abs(together(there) - known[2])).toBeLessThan(0.16);
  });
});

test('two in three of them stand between two thirds and one and a half times as far off as was found', () => {
  const known = Object.values(PATTERNS).flatMap((stars) => Object.entries(stars));
  const shares = known.flatMap(([name, star]) => {
    const [first] = starAt(star);
    return first && star[3] !== undefined ? [{ name, share: first.years / star[3] }] : [];
  });
  expect(shares).toHaveLength(57);
  const near = shares.filter(({ share }) => share > 2 / 3 && share < 1.5);
  expect(near.length / shares.length).toBeGreaterThan(2 / 3);
  // The worst of them is Adhara, at three times its distance.
  expect(shares.filter(({ share }) => share < 1 / 3.2 || share > 3.2)).toEqual([]);
  const middle = shares.map(({ share }) => share).sort((one, other) => one - other)[28] as number;
  expect(Math.abs(Math.log2(middle))).toBeLessThan(0.2);
});

test('the red ones are cool, and the blue ones are hot', () => {
  const heatOf = (pattern: string, star: string) => {
    return starAt(PATTERNS[pattern]?.[star] ?? [0, 0, 0])[0]?.light[7] ?? 0;
  };
  expect(heatOf('Orion', 'Betelgeuse')).toBeLessThan(3700);
  expect(heatOf('the rest of the sky', 'Antares')).toBeLessThan(3700);
  expect(heatOf('Orion', 'Rigel')).toBeGreaterThan(9500);
  expect(heatOf('the rest of the sky', 'Spica')).toBeGreaterThan(12_000);
});

test('they are as many as an eye counts, and none is too faint for one', () => {
  expect(LIGHTS).toHaveLength(5061);
  expect(Math.max(...LIGHTS.map(({ looks }) => looks))).toBeLessThan(6.01);
  // The same list has 93 stars up to 2.5, beside the Sun. Thirteen of them are things of their own here, and some of the
  // others are two that stand side by side.
  const bright = LIGHTS.filter(({ looks }) => looks < 2.505).length;
  expect(bright).toBeGreaterThan(70);
  expect(bright).toBeLessThan(90);
});

test('no star that has a recipe of its own stands in the list as well', () => {
  const own = cosmos.things.filter(({ id, parent }) => {
    return parent === inCosmos('near-stars') && id !== inCosmos('oort-cloud');
  });
  expect(own).toHaveLength(18);
  for (const { id } of own) {
    const { out } = seen('earth', id.replace('block:cosmos/', ''), dateOf('2000-01-01'));
    expect(
      lightsAt(out, 0.02).map(({ light }) => light),
      id,
    ).toEqual([]);
  }
});

/** How a light goes across the sky: how many seconds of arc in a year, to the east and to the north. */
function goesAcross([x, y, z, a, b, c]: ListedLight): readonly [east: number, north: number] {
  const toward = inTheSky([x, y, z]);
  const [long, fast] = [Math.hypot(x, y, z), Math.hypot(a, b, c)];
  const way = inTheSky([a, b, c]);
  const { north: up } = sky();
  const east = unit(crossed(up, toward));
  const north = crossed(toward, east);
  const seconds = ((fast / long) * 365.25 * 86400 * 180 * 3600) / Math.PI;
  return [seconds * dotOf(way, east), seconds * dotOf(way, north)];
}

test.each([
  // These three go across faster than all the others in the list. As the satellite Gaia has measured them.
  ['Epsilon Indi', turned(22, 3.4), below(56, 47.2), 3.967, -2.536],
  ['40 Eridani', turned(4, 15.3), below(7, 39.2), -2.24, -3.422],
  ['82 Eridani', turned(3, 19.9), below(43, 4.2), 3.035, 0.727],
] as const)('%s goes its way across the sky, as fast as was measured', (_, round, north, toEast, toNorth) => {
  const [light] = lightsAt(directionOf(round, north), 0.05);
  const [east, up] = goesAcross(light?.light as ListedLight);
  expect(Math.abs(east - toEast)).toBeLessThan(0.05);
  expect(Math.abs(up - toNorth)).toBeLessThan(0.05);
});
