import type { CloudOutside } from '../../contract/outside.ts';
import { lights, type Placed, type Strewn } from './strewn.ts';

/* A galaxy with arms and a glow, and a web of galaxies for it to lie in. */

const YEAR = 365;

export const ARMS = {
  number: 3,
  pitch: 14,
  strength: 0.8,
  turn: { period: { days: 9 * YEAR, nanoseconds: 0 }, zero: { day: 40, nanoseconds: 0 } },
};

export const DISC = { disc: { radius: 5e20, half: 1.5e20, thick: 8e18, arms: ARMS } };

export const STARS = lights({ seed: 1, count: 1e11, greatest: 100, spread: DISC });

export const MIDDLE = lights({
  seed: 2,
  count: 1e10,
  greatest: 50,
  spread: { ball: { radius: 1e20, half: 2e19 } },
});

export const GLOW = {
  name: 'glow',
  look: 'gas',
  material: 'gas',
  seed: 3,
  light: { watts: 6e36, kelvin: 9000 },
  spread: DISC,
} as CloudOutside;

export const GALAXY: Strewn = { swarms: [STARS, MIDDLE], clouds: [GLOW] };

/** A web of so many galaxies, all round the middle of every picture. */
export const WEB: Placed = {
  id: 'block:all',
  at: [0, 0, 0],
  strewn: {
    swarms: [
      {
        ...lights({
          seed: 5,
          count: 2e10,
          greatest: 1e8,
          each: {
            radius: { least: 3e20, most: 1.2e21 },
            light: { watts: { least: 1.4e37, most: 1.25e38 }, kelvin: { least: 3900, most: 11_000 } },
          },
          spread: { web: { radius: 4.4e26, voids: 1.6e24 } },
        }),
        look: 'galaxies',
      },
    ],
  },
};
