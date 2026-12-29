import type { Goal } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import type { Room } from './spots.ts';

/* Where a click into the picture leads that hits nothing with a name. */

/** While a picture of a town is so wide, in metres, a click on a wall, a roof or a street flies there. */
const AMONG_HOUSES = { atMost: 2100, atLeast: 2 };
/** The view that it comes to is no wider than this, in metres. The front of a house fills it. */
const FRONT = 28;
/** Two clicks make the picture so many times as wide. */
const CLOSER = 0.36;

/** A place on the page, as a spot in the picture: so far to the right of its middle and so far up, in widths of it. */
export function spotIn({ across, down }: Room, x: number, y: number): readonly [right: number, up: number] {
  const width = Math.min(across, down);
  return [(x - across / 2) / width, (down / 2 - y) / width];
}

/** Where one click flies: among houses to what it hits, and else nowhere. */
export function goalOfClick({ view, around }: Shown, at: readonly [number, number]): Goal | undefined {
  const { width } = view;
  const isInTown = around.some(({ isOnGround, isElsewhere }) => isOnGround && !isElsewhere);
  if (!isInTown || width > AMONG_HOUSES.atMost || width < AMONG_HOUSES.atLeast) return undefined;
  return { spot: { at, width: Math.min(width, FRONT) } };
}

/** Where two clicks fly: closer, and over a ground to what they hit. Where the first one leads closer, it is under way. */
export function goalOfTwoClicks(shown: Shown, at: readonly [number, number]): Goal | undefined {
  const { width } = shown.view;
  if (goalOfClick(shown, at) && width > FRONT) return undefined;
  return { spot: { at, width: CLOSER * width } };
}
