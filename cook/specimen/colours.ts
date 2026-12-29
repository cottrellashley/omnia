import type { Colour } from '../../contract/forms.ts';

/*
 * Colours as amounts of light.
 *
 * The numbers of a colour on a screen are no amounts of light: half the number gives about a fifth of the light. So
 * whoever mixes colours goes over to light first, and back again at the end. The rule for that has a power of 2.4 in it,
 * and two machines may differ in the last bit of a power. Here it is made from products and a root, so all of them agree.
 */

/** Amounts of red, green and blue light. White gives back 1 of each. */
export type Light = readonly [red: number, green: number, blue: number];

/** A colour with its share in a mixture. */
export interface Mixed {
  readonly wash: Colour;
  readonly share: number;
}

/** The colour that some colours give together, each by its share of the whole. The shares come to 1. */
export function mixed(colours: readonly Mixed[]): Colour {
  const light = colours.map(({ wash, share }) => ({ light: lightOf(wash), share }));
  const sum = (at: 0 | 1 | 2) => light.reduce((sum, { light, share }) => sum + light[at] * share, 0);
  return `#${[sum(0), sum(1), sum(2)].map(digitsOf).join('')}`;
}

export function lightOf(colour: Colour): Light {
  const part = (at: number) => lightAt(Number.parseInt(colour.slice(at, at + 2), 16) / 255);
  return [part(1), part(3), part(5)];
}

/** How much light a screen gives for a number from 0 to 1. This is the rule of sRGB, which every screen follows. */
export function lightAt(number: number): number {
  if (number <= 0.04045) return number / 12.92;
  const base = (number + 0.055) / 1.055;
  // The power of 2.4 is the square of the power of 1.2, and that is the base times its own fifth root.
  const part = base * fifthRoot(base);
  return part * part;
}

/** The number that gives this five times multiplied by itself, found by going closer to it until nothing changes. */
function fifthRoot(of: number): number {
  let root = 1;
  for (;;) {
    const next = root - (root - of / (root * root * root * root)) / 5;
    if (!(next < root)) return root;
    root = next;
  }
}

/** The amounts of light that lie just between two numbers of a colour: between 0 and 1, between 1 and 2, up to 255. */
const BETWEEN = Array.from({ length: 255 }, (_, number) => lightAt((number + 0.5) / 255));

/** The two digits that give an amount of light, or come nearest to it on a screen. */
function digitsOf(light: number): string {
  const number = BETWEEN.filter((between) => between <= light).length;
  return number.toString(16).padStart(2, '0');
}
