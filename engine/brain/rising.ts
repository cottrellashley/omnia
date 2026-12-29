import { type LivesOutside, levelOfStay, type StaysPage, sunkAt } from '../../contract/lives.ts';
import type { Tile } from '../../contract/tiles.ts';
import { compareDates, type Stretch } from '../../contract/time/dates.ts';
import type { Known } from '../plan/known.ts';
import { COMES_OUT, risenSince } from './coming.ts';
import { overAt } from './entries.ts';
import type { Standing } from './standing.ts';

/*
 * How far the stays of each page stand out of the ground.
 *
 * As the view comes nearer they come out by their own size, and what stands in for others goes back into the ground once
 * those are out. That follows from the view alone. But a page may come after the picture that asks for it. Then its stays
 * rise evenly from the ground, and whatever stands in for them stays until they are out. So nothing is there all at once,
 * and no picture on the way is without both.
 */

/** How far the stays of a page stand out of the ground in one picture. */
export interface Rising {
  /**
   * How far they are sunk into it, from 0 to 1: where they stand in for others that are out by now, and where the page has
   * only just come.
   */
  readonly sunk: number;
  /** Of what stands in for others, how far it has gone because those are out. */
  readonly gone?: number;
  /** Whether any of that changes by itself, because this page or one that it stands in for has only just come. */
  readonly isMoving: boolean;
}

/** A page whose stays may stand in for others. */
export interface MayStandIn extends StaysPage {
  /** Said where the picture does not ask for those others, because it shows too many tiles of them. So nothing goes. */
  readonly hasToStay?: true;
}

/** Says it of any page that a picture asks for on one plate, where whatever is `outFrom` large begins to come out. */
export function risingIn(
  known: Known,
  { lives, seenFrom }: Standing,
  pages: readonly StaysPage[],
  outFrom: number,
): (page: MayStandIn) => Rising {
  const isHere = ({ page }: StaysPage) => known.stays(page) !== undefined;
  /** For how many seconds something has stood where a page stands, or `Infinity` where it was there all along. */
  const thereFor = (page: StaysPage) => {
    return isHere(page) ? (known.late?.get(page.page) ?? Number.POSITIVE_INFINITY) : 0;
  };
  const late = pages.filter((page) => thereFor(page) < 2 * COMES_OUT);

  /** How far a page has gone that stands in for others, and whether it goes on by itself. */
  function goneOf(page: MayStandIn): { readonly gone: number; readonly goesOn?: boolean } {
    const gone = sunkFrom(page, outFrom);
    // The directory of a picture half as wide does not name it any more. So it has to be gone by then.
    const atLeast = Math.max(sunkFrom(page, 2 * seenFrom), known.gone?.get(page.page) ?? gone);
    if (atLeast >= gone) return { gone };
    // It may wait for others, but nobody asks for it only for that.
    if (gone === 1 && !isHere(page)) return { gone };
    const others = late.filter((one) => standsInFor(page, one, lives));
    const areOut = Math.min(1, ...others.map((one) => risenSince(thereFor(one) - COMES_OUT)));
    const most = Math.max(atLeast, areOut);
    return most < gone ? { gone: most, goesOn: others.every(isHere) } : { gone };
  }

  return (page) => {
    const { gone, goesOn = false } = goneOf(page);
    const risen = risenSince(thereFor(page));
    return {
      sunk: risen === 1 ? gone : 1 - (1 - gone) * risen,
      ...(page.standsFor !== undefined && { gone }),
      isMoving: isHere(page) && (risen < 1 || goesOn),
    };
  };
}

/**
 * How far the stays of a page have sunk into the ground, from 0 to 1, where whatever is `outFrom` large begins to come out.
 * Only what stands in for others does so, and it is gone at 1.
 */
export function sunkFrom({ standsFor, hasToStay }: MayStandIn, outFrom: number): number {
  return standsFor === undefined || hasToStay ? 0 : sunkAt(standsFor, outFrom);
}

/**
 * Whether another page may hold what a page holds, right before it in time or right after it. A page that has room for them
 * holds things of several sizes, so the other may hold larger ones too.
 */
export function isNextInTime(page: StaysPage, other: StaysPage, { radius }: LivesOutside): boolean {
  const follows = (first: Stretch, next: Stretch) => compareDates(first.to, next.from) === 0;
  if (!follows(page.dates, other.dates) && !follows(other.dates, page.dates)) return false;
  const isLargeEnough = levelOfStay(radius, other.largest) <= levelOfStay(radius, page.largest);
  return isLargeEnough && page.standsFor === other.standsFor && haveMet(page.tile, other.tile);
}

/**
 * Whether any stay of a page may be one that the stays of another page stand in for. These may stand in for smaller ones
 * themselves, as a block does for its rows and a row for its houses.
 */
function standsInFor({ standsFor, tile }: StaysPage, other: StaysPage, { radius }: LivesOutside): boolean {
  if (standsFor === undefined || other.standsFor === standsFor) return false;
  return levelOfStay(radius, other.largest) === levelOfStay(radius, standsFor) && haveMet(tile, other.tile);
}

/** Whether two tiles have any ground in common. */
function haveMet(one: Tile, other: Tile): boolean {
  const level = Math.min(one.level, other.level);
  const [first, second] = [overAt(one, level), overAt(other, level)];
  return first.face === second.face && first.x === second.x && first.y === second.y;
}
