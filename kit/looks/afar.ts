import { colourOfLook, PALE } from './looks.ts';
import { type Colour, colourOfWarmth } from './warmth.ts';

/** What is seen of a body from very far off. */
export interface FromAfar {
  readonly look: string;
  /** The look that it comes from, and how much of the way is gone. */
  readonly from?: { readonly look: string; readonly gone: number };
  /** The light that it gives. */
  readonly light?: { readonly kelvin: number };
  /** What a map of its ground throws back on the whole, in shares of light, and how much of that map has come in. */
  readonly tone?: { readonly shares: Colour; readonly come: number };
}

/**
 * The colour that a thing has from very far off. The most of its red, green and blue is 1, because a mark is as bright as
 * marks are, however dark the ground is. A thing that is no body is pale.
 */
export function colourFromAfar(seen: FromAfar | undefined): Colour {
  if (!seen) return PALE;
  const { look, from, light, tone } = seen;
  if (light) return withMostOf1(colourOfWarmth(light.kelvin));
  const now = colourOfLook(look);
  const own = from ? between(colourOfLook(from.look), now, from.gone) : now;
  return tone ? between(own, palerThan(tone.shares), tone.come) : own;
}

function between(before: Colour, now: Colour, gone: number): Colour {
  return withMostOf1(now.map((part, at) => (before[at] ?? 0) * (1 - gone) + part * gone));
}

/** A point is bright, and a bright colour looks paler. So a ground is told so much paler than it is. */
const PALER = 0.15;

function palerThan(shares: Colour): Colour {
  return withMostOf1(withMostOf1(shares).map((part) => PALER + (1 - PALER) * part));
}

function withMostOf1([red = 0, green = 0, blue = 0]: readonly number[]): Colour {
  const most = Math.max(red, green, blue);
  return [red / most, green / most, blue / most];
}
