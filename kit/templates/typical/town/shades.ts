import type { Colour } from '../../../../contract/buildings.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { dressIn, dyeOf, type Rgb } from '../../building/dress.ts';

/*
 * Sun and rain change every wall and every roof, and no two in the same way. So houses of one sort stand beside each other
 * in many shades of the colour that the rules give for them.
 */

/** So many shades there are of the walls of a house, and so many of its roof. */
const SHADES = 8;

interface Weather {
  /** How much of its colour has gone over into grey, on the newest and on the oldest, as a share. */
  readonly faded: readonly [least: number, most: number];
  /** How light it is, on the darkest and on the lightest, where 1 leaves it as it was. */
  readonly light: readonly [least: number, most: number];
}

const ON_WALLS: Weather = { faded: [0, 0.25], light: [0.88, 1.08] };
const ON_ROOFS: Weather = { faded: [0.1, 0.55], light: [0.78, 1.16] };

/** The seed of the shades of a house. */
const SHADED = 57;

/** Which shades a house has. There are `SHADES` times `SHADES` of them. */
export function shadesOf(seed: number): number {
  return Math.floor(SHADES * SHADES * thrown(seed, SHADED));
}

/** The dress of a house in one of its shades (`kit/templates/building/dress.ts`). */
export function inShades(dress: Uint8Array, shades: number): Uint8Array {
  const { wallColour, roofColour } = dressIn(dress);
  const wall = dyeOf(weathered(wallColour, ON_WALLS, seedIn(SHADED, Math.floor(shades / SHADES))));
  const over = dyeOf(weathered(roofColour, ON_ROOFS, seedIn(SHADED, SHADES + (shades % SHADES))));
  return Uint8Array.of(wall % 256, wall >> 8, over % 256, over >> 8, dress[4] as number);
}

function weathered(colour: Rgb, { faded, light }: Weather, seed: number): Colour {
  const [gone, times] = [between(faded, thrown(seed, 0)), between(light, thrown(seed, 1))];
  const grey = (colour[0] + colour[1] + colour[2]) / 3;
  const told = colour.map((part) => {
    const shown = Math.min(255, Math.round(times * (part + gone * (grey - part))));
    return shown.toString(16).padStart(2, '0');
  });
  return `#${told.join('')}`;
}

function between([least, most]: readonly [number, number], share: number): number {
  return least + share * (most - least);
}
