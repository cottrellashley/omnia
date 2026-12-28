import type { Colour } from './warmth.ts';

/** How a thin line is drawn. */
export interface LineLook {
  /** Its light on the screen, and how much of that has the colour of its thing: from 0 to 1. */
  readonly light: Colour;
  readonly tinted: number;
  /** How wide it is, in pixels of a picture whose short side has 720 of them. */
  readonly wide: number;
  /** How much is left of it at its far end, from 0 to 1. */
  readonly faded: number;
  /** How much of what lies behind it a line hides, from 0 to 1. */
  readonly hides: number;
}

const ORBIT: LineLook = { light: [0.26, 0.36, 0.55], tinted: 0.65, wide: 1.3, faded: 0.12, hides: 0.4 };

/** The standard looks of lines, by the names that recipes give them. */
const LINES: Readonly<Record<string, LineLook>> = { orbit: ORBIT };

/** How a line with this look is drawn. One that the kit does not have is drawn as an orbit is. */
export function lineOf(look: string): LineLook {
  return LINES[look] ?? ORBIT;
}
