import { colourOfLook, PALE } from './looks.ts';
import { type Colour, colourOfWarmth } from './warmth.ts';

/** What is seen of a body from very far off. */
export interface FromAfar {
  readonly look: string;
  /** The look that it comes from, and how much of the way is gone. */
  readonly from?: { readonly look: string; readonly gone: number };
  /** The light that it gives. */
  readonly light?: { readonly kelvin: number };
}

/**
 * The colour that a thing has from very far off. The most of its red, green and blue is 1, because a mark is as bright as
 * marks are, however dark the ground is. A thing that is no body is pale.
 */
export function colourFromAfar(seen: FromAfar | undefined): Colour {
  if (!seen) return PALE;
  const { look, from, light } = seen;
  if (light) return withMostOf1(colourOfWarmth(light.kelvin));
  const now = colourOfLook(look);
  if (!from) return now;
  const before = colourOfLook(from.look);
  return withMostOf1(now.map((part, at) => (before[at] ?? 0) * (1 - from.gone) + part * from.gone));
}

function withMostOf1([red = 0, green = 0, blue = 0]: readonly number[]): Colour {
  const most = Math.max(red, green, blue);
  return [red / most, green / most, blue / most];
}
