import type { Colour } from './warmth.ts';

/** How the rubble of a ring looks from so far off that no piece of it is seen. */
export interface RingLook {
  /** What its pieces throw back of red, green and blue: where they lie far apart, and where they lie close together. */
  readonly thin: Colour;
  readonly close: Colour;
  /** How much closer the pieces lie in one ringlet than in the next: 0 is an even sheet, and 1 is rough. */
  readonly rough: number;
  /** The share of fine dust among them, from 0 to 1. Dust glows when the light comes from behind it. */
  readonly dust: number;
}

/** Where they lie far apart, the pieces of a ring are darker: dust from outside has blackened more of each. */
const ICE: RingLook = { thin: [0.3, 0.265, 0.23], close: [1.16, 0.99, 0.77], rough: 0.7, dust: 0.05 };
const DARK: RingLook = { thin: [0.055, 0.053, 0.051], close: [0.075, 0.073, 0.071], rough: 0.2, dust: 0.05 };

/** The standard looks of rings, by the names that recipes give them. */
const RINGS: Readonly<Record<string, RingLook>> = { 'ice rings': ICE, 'dark rings': DARK };

/** How a ring with this look is drawn. One that the kit does not have is drawn as ice. */
export function ringLookOf(look: string): RingLook {
  return RINGS[look] ?? ICE;
}
