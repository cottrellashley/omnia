import type { Covered, Cut } from '../../contract/outside.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { shareGone } from '../../contract/time/notches.ts';
import type { Grid, Shown } from '../plan/plan.ts';

/* What a piece of a layer shows at a date, from the list of dates at which it changes. */

/** What a page says of one piece: its cuts in order of date, and the first instant that none of them serves. */
export interface Dated<Link> {
  readonly cuts: readonly Cut<Link>[];
  readonly end: ExactDate;
}

export const NOTHING: Shown = { now: 'nothing' };

/** Which cut serves a date, or -1 where none does. It is found by halving the list. */
export function cutAt({ cuts, end }: Dated<unknown>, date: ExactDate): number {
  if (compareDates(date, end) >= 0) return -1;
  let [reached, ahead] = [-1, cuts.length];
  while (ahead - reached > 1) {
    const middle = (reached + ahead) >> 1;
    if (compareDates((cuts[middle] as Cut<unknown>).from, date) <= 0) reached = middle;
    else ahead = middle;
  }
  return reached;
}

/** What a piece shows at a date: one grid, or two on the way from one to the other. Where no cut serves, nothing. */
export function shownAt<Link extends object>(
  piece: Dated<Link>,
  date: ExactDate,
  gridOf: (link: Link) => Grid,
): Shown {
  const at = cutAt(piece, date);
  const [cut, next] = [piece.cuts[at], piece.cuts[at + 1]];
  if (!cut) return NOTHING;
  const now = shownBy<Link>(cut, gridOf);
  const then = cut.blends && next ? shownBy<Link>(next, gridOf) : now;
  // Two pieces that are covered whole, or two that are empty, have nothing between them.
  if (!next || then === now) return now === 'nothing' ? NOTHING : { now };
  const { from, bySpot } = cut;
  if (!bySpot) return { now, next: { grid: then, gone: shareGone(from, next.from, date) } };
  const { since, coarser = 0, until } = bySpot;
  const gone = shareGone(since, until ?? next.from, date);
  return { now, next: { grid: then, gone, bySpot: { coarser, ...(until && { shoresAlone: true }) } } };
}

/** The grid of a piece, or the word that stands in its place. */
export function shownBy<Link extends object>(piece: Covered<Link>, gridOf: (link: Link) => Grid): Grid {
  if ('whole' in piece) return 'whole';
  return 'nothing' in piece ? 'nothing' : gridOf(piece);
}

/** What a piece is read from at a date: one grid, or two on the way from one to the other. */
export function linksAt<Link extends object>(piece: Dated<Link>, date: ExactDate): readonly Link[] {
  const links: Link[] = [];
  shownAt(piece, date, (link) => {
    links.push(link);
    return 'whole';
  });
  return links;
}

/** The pages that what is shown is read from. */
export function* pagesOf({ now, next }: Shown): Generator<string> {
  if (typeof now === 'object') yield now.page;
  if (typeof next?.grid === 'object') yield next.grid.page;
}
