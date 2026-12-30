import type { PageName } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { PartOfTile, Shown } from '../plan/plan.ts';
import { pagesOf } from './cuts.ts';
import { softly } from './widths.ts';

/*
 * How a tile comes out that was not here in time. Something else has stood in its place until now: a coarser tile, the same
 * one at another level in time, or the coarse look. The tile comes out over that evenly, so nothing in the picture changes at
 * once.
 */

/** So many seconds after a tile has come it begins to come out, and so many it takes from there until it is out in full. */
const { beginsAfterSeconds: BEGINS_AFTER, seconds: COMES_OUT } = limits.pictures.comesOut;

export { BEGINS_AFTER, COMES_OUT };

/** No clock of a browser tells two instants apart that lie closer together than this. It is told in seconds. */
const AT_ONCE = 1e-6;

/** Something that can be drawn in the place of a tile. */
export interface Source {
  readonly shown: Shown;
  /** The tile whose grids those are. */
  readonly of: Tile;
  /** For how many seconds it has been here, or `Infinity` where it was there all along. */
  readonly held: number;
}

/** For how many seconds all has been here that something is read from. */
export function heldFor(shown: Shown, late: ReadonlyMap<PageName, number>): number {
  let held = Number.POSITIVE_INFINITY;
  for (const page of pagesOf(shown)) held = Math.min(held, late.get(page) ?? held);
  return held;
}

/**
 * What is drawn out of what may be. That stands in a list with the best first, down to the first that was there all along.
 *
 * One change follows on another: soon after something better is here than what is drawn, the best of all that is here by
 * then comes out over it. Pages come in bursts with the coarsest first, so that short wait spares most pictures a change
 * that is about to be overtaken. What comes while a change is on its way waits until that is done. So the picture never
 * goes back and never leaps, in whatever order the pages come. It follows from when they came alone, and nobody has to
 * remember what was drawn before. Where nothing was there all along, the coarse look was drawn at first.
 */
export function cameOut(sources: readonly Source[]): readonly PartOfTile[] {
  let drawn = sources.findIndex(({ held }) => held === Number.POSITIVE_INFINITY);
  if (drawn < 0) drawn = sources.length;
  /** How many seconds ago the last change was over. */
  let ended = Number.POSITIVE_INFINITY;
  while (drawn > 0) {
    const better = sources.slice(0, drawn);
    const began = Math.min(ended, Math.max(...better.map(({ held }) => held)) - BEGINS_AFTER);
    if (began <= 0) break;
    // Which came in time for it may not go by a rounding, for then it could be another one in the next picture.
    const comes = better.findIndex(({ held }) => held > began - AT_ONCE);
    const out = began / COMES_OUT;
    if (out < 1) return [...partOf(sources[comes], out), ...partOf(sources[drawn], 1 - out)];
    [drawn, ended] = [comes, began - COMES_OUT];
  }
  return partOf(sources[drawn], 1);
}

function partOf(source: Source | undefined, counts: number): readonly PartOfTile[] {
  return source && counts > 0 ? [{ shown: source.shown, of: source.of, counts }] : [];
}

/** How much of something is out that has been here for so many seconds, where nothing else comes in its place. */
export function shareOut(held: number): number {
  return Math.min(1, Math.max(0, (held - BEGINS_AFTER) / COMES_OUT));
}

/**
 * How far what stands on the ground has risen out of it, so many seconds after its page has come: from 0 up to 1. Nothing
 * gives way to it, so it begins at once.
 */
export function risenSince(held: number): number {
  return softly(Math.min(1, Math.max(0, held / COMES_OUT)));
}

/** What a tile is drawn from, and what the one over it is, as one. The first counts for so much, and the other for the rest. */
export function bothOf(
  own: readonly PartOfTile[],
  counts: number,
  over: readonly PartOfTile[],
  cover = false,
): readonly PartOfTile[] {
  let fine = counts;
  let coarse = 1 - counts;
  // Picture pixels are interchangeable only at the same date and place. Where one level
  // is missing or still fading in, give its unused share to the one already on screen.
  // Keep the incoming level's original fade, even very near a zoom boundary.
  if (cover) {
    const a = own.reduce((sum, p) => sum + p.counts, 0);
    const b = over.reduce((sum, p) => sum + p.counts, 0);
    if (a > b) fine = 1 - (coarse * b) / a;
    if (b > a) coarse = 1 - (fine * a) / b;
  }
  const parts = new Map<string, PartOfTile>();
  for (const [list, share] of [[own, fine] as const, [over, coarse] as const]) {
    for (const part of list) {
      const name = [part.of.level, ...pagesOf(part.shown)].join(' ');
      const all = share * part.counts + (parts.get(name)?.counts ?? 0);
      if (all > 0) parts.set(name, { ...part, counts: all });
    }
  }
  return [...parts.values()];
}
