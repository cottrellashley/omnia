import { describe, expect, test } from 'vitest';
import { amountOfAll, crowdOf, fallOf } from '../../contract/crowds.ts';
import {
  axesOf,
  between,
  cosmos,
  crossed,
  dateOf,
  dotOf,
  inCosmos,
  inSolarSystem,
  looksOf,
  placeInSky,
  seen,
  sky,
} from './sky.ts';

/* The great galaxies beyond our neighbours, held against the sky as it is seen from the Earth. */

const TODAY = dateOf('2026-09-22');
const LIGHT_YEAR = 9.4607304725808e15;

const turned = (hours: number, minutes: number) => 15 * (hours + minutes / 60);
const above = (degrees: number, minutes: number) => degrees + minutes / 60;
const below = (degrees: number, minutes: number) => -above(degrees, minutes);

/**
 * Where each stands in the sky of the year 2000, how far off it is in millions of light-years, and how bright all of it looks
 * to the eye. As the lists of galaxies have them.
 */
const SKY: Readonly<Record<string, readonly [round: number, north: number, far: number, looks: number]>> = {
  m81: [turned(9, 55.6), above(69, 4), 11.8, 6.9],
  m82: [turned(9, 55.9), above(69, 41), 11.5, 8.4],
  'centaurus-a': [turned(13, 25.5), below(43, 1), 12.4, 6.8],
  'sculptor-galaxy': [turned(0, 47.6), below(25, 17), 11.4, 7.2],
  m83: [turned(13, 37.0), below(29, 52), 14.7, 7.5],
  pinwheel: [turned(14, 3.2), above(54, 21), 24.1, 7.9],
  whirlpool: [turned(13, 29.9), above(47, 12), 25.7, 8.4],
  'ngc-5195': [turned(13, 30.0), above(47, 16), 25.7, 9.6],
  sombrero: [turned(12, 40.0), below(11, 37), 31.1, 8.0],
  m87: [turned(12, 30.8), above(12, 23), 54.5, 8.6],
  m49: [turned(12, 29.8), above(8, 0), 54.5, 8.4],
  m86: [turned(12, 26.2), above(12, 57), 58.4, 8.9],
  m60: [turned(12, 43.7), above(11, 33), 53.8, 8.8],
  m100: [turned(12, 22.9), above(15, 49), 49.6, 9.3],
  'ngc-4889': [turned(13, 0.1), above(27, 59), 323, 11.5],
  'ngc-4874': [turned(12, 59.6), above(27, 57), 323, 11.4],
};

/**
 * How far each disc leans away from lying flat before us, which way that end of it lies that goes away from us, from north
 * over east, and which way it turns. In degrees, as the papers that its recipe names have measured them.
 */
const LEANS: Readonly<Record<string, readonly [lean: number, goesAway: number, turns: 'left' | 'right']>> = {
  m81: [59, 330, 'left'],
  'sculptor-galaxy': [78, 232, 'right'],
  m83: [24, 225, 'right'],
  pinwheel: [18, 39, 'left'],
  whirlpool: [22, 172, 'left'],
};

/** All that gives light in a galaxy, in watts. */
function wattsOf(name: string): number {
  return cosmos.parts.reduce((sum, part) => {
    if (!('of' in part) || part.of !== inCosmos(name)) return sum;
    if (part.kind === 'cloud') return sum + (part.light?.watts ?? 0);
    if (part.kind !== 'swarm' || !part.each.light || part.each.is === 'crowd') return sum;
    return sum + amountOfAll(fallOf(part.each.light.watts, crowdOf(part)));
  }, 0);
}

describe('each great galaxy stands in our sky where it does, and as far off', () => {
  for (const [name, [round, north, far, looks]] of Object.entries(SKY)) {
    test(name, () => {
      const [found, high] = placeInSky(name);
      const off = [found - round, high - north].map((by) => ((((by + 180) % 360) + 360) % 360) - 180);
      // The axis of the Earth has swung on by a seventh of a degree since the year of those lists.
      expect(Math.abs(off[0] ?? 90) * Math.cos((north * Math.PI) / 180)).toBeLessThan(0.17);
      expect(Math.abs(off[1] ?? 90)).toBeLessThan(0.17);
      expect(seen('earth', name, TODAY).distance / LIGHT_YEAR / 1e6 / far).toBeCloseTo(1, 1);
      // A recipe tells all of its light. The eye sees about half of that, because much of it is too red for us.
      const light = looksOf(name, wattsOf(name));
      expect(looks - light, `${light}`).toBeGreaterThan(0.4);
      expect(looks - light, `${light}`).toBeLessThan(1.1);
    });
  }
});

describe('each disc lies in space as it was measured', () => {
  for (const [name, [lean, goesAway, turns]] of Object.entries(LEANS)) {
    test(name, () => {
      const out = seen('earth', name, TODAY).out;
      const up = inSolarSystem(axesOf(inCosmos(name))[2]);
      const tipped = between(up, out);
      // Whatever turns eastward about an up that points to us turns to the left.
      expect(tipped > 90 ? 'left' : 'right').toBe(turns);
      expect(Math.abs(Math.min(tipped, 180 - tipped) - lean)).toBeLessThan(2.5);
      // The end that lies this way goes straight away from us.
      const away = crossed(out, up);
      const east = crossed(sky().north, out);
      const way = (Math.atan2(dotOf(away, east), dotOf(away, crossed(out, east))) * 180) / Math.PI;
      expect(Math.abs(((way - goesAway + 540 + 360) % 360) - 180)).toBeLessThan(3);
    });
  }
});
