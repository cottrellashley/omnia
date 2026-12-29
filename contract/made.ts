import type { Id } from './names.ts';
import type { PageName } from './pages.ts';
import type { Carrier } from './places.ts';
import type { Tile } from './tiles.ts';

/*
 * Pages that nobody cooks.
 *
 * Where no recipe tells of the ground, the visitor's own machine makes it: its heights, what covers it and what stands on
 * it. It goes by the rules of the body (`typical.ts`) and by what is known of the place at the date. Such a page has the
 * form of a cooked one, so whoever draws it cannot tell the two apart.
 *
 * Its name says all that it is made from. So one name is one page, on every machine and whichever way a visitor came, and
 * nobody has to look anything up to ask for it. The name of a cooked page is a hash, and never looks like that.
 */
export interface Made {
  readonly holds: 'heights' | 'stays';
  readonly of: Id;
  /** The page with the rules of the body. */
  readonly rules: PageName;
  /** The plate that its places are counted along, or `none`. */
  readonly plate: Carrier;
  readonly tile: Tile;
  /** Which of the stretches of dates of the rules it is made for, counted from 0. */
  readonly piece: number;
}

const MADE = 'made';

export function nameOfMade({ holds, of, rules, plate, tile, piece }: Made): PageName {
  const { face, level, x, y } = tile;
  return `${MADE} ${JSON.stringify([holds, of, rules, plate, face, level, x, y, piece])}`;
}

export function isMade(name: PageName): boolean {
  return name.startsWith(MADE);
}

/** What a page is made from, by its name. */
export function madeFrom(name: PageName): Made {
  const [holds, of, rules, plate, face, level, x, y, piece] = JSON.parse(name.slice(MADE.length + 1));
  return { holds, of, rules, plate, tile: { face, level, x, y }, piece };
}
