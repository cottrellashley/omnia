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

const ON_WALLS: Weather = { faded: [0, 0.25], light: [0.82, 1.12] };
const ON_ROOFS: Weather = { faded: [0.05, 0.45], light: [0.68, 1.22] };

/** The seed of the shades of a house. */
const SHADED = 57;

/** Which shades a house has. There are `SHADES` times `SHADES` of them. */
export function shadesOf(seed: number): number {
  return Math.floor(SHADES * SHADES * thrown(seed, SHADED));
}

/** The dress of a house in one of its shades (`kit/templates/building/dress.ts`). */
export function inShades(dress: Uint8Array, shades: number): Uint8Array {
  const { wallColour, roofColour } = dressIn(dress);
  const wall = dyeOf(weathered(wallColour, ON_WALLS, Math.floor(shades / SHADES)));
  const over = dyeOf(weathered(roofColour, ON_ROOFS, SHADES + (shades % SHADES)));
  return Uint8Array.of(wall % 256, wall >> 8, over % 256, over >> 8, dress[4] as number);
}

function weathered(colour: Rgb, { faded, light }: Weather, shade: number): Colour {
  // Eight random draws clustered at the bright end made most roofs the same after rounding to a page.
  // Use the whole range of lightness. A house still draws both its shades and its fading by chance.
  const gone = between(faded, thrown(seedIn(SHADED, shade), 0));
  const times = between(light, (shade % SHADES) / (SHADES - 1));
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
