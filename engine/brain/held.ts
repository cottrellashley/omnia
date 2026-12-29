import type { PageLink, PageName } from '../../contract/pages.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Grid, Shown } from '../plan/plan.ts';
import { NOTHING, pagesOf, shownAt } from './cuts.ts';
import type { Said } from './entries.ts';
import { atLevelInTime } from './pace.ts';

/*
 * What a tile shows at a date, and what shows there while its grids are on their way.
 *
 * A change of pace calls for another level in time, and nothing of that may be here yet. The same tile at another level
 * is as sharp as the picture was until now, so it comes before any coarser tile.
 */

/** What a tile shows at a date, or nothing where the page that says so is not held. */
export function shownIn(
  { missing, of }: Said,
  halved: number,
  date: ExactDate,
  gridOf: (link: PageLink) => Grid = onlyGrid,
): Shown | undefined {
  if (missing.length > 0) return undefined;
  const entry = of && atLevelInTime(of.entries, halved);
  return entry ? shownAt(entry, date, gridOf) : NOTHING;
}

/** The page of a tile holds one grid. */
export function onlyGrid({ page }: PageLink): Grid {
  return { page, grid: 0 };
}

/** One layer in a picture, as it is read in time. */
export interface LayerInTime {
  /** What the directory says of each tile that the picture shows. */
  readonly tiles: readonly Said[];
  /** The level in time that the picture asks for. */
  readonly halved: number;
  readonly date: ExactDate;
  /** Whether each key goes over into the next one. Else the layer changes in one step. */
  readonly goesOver: boolean;
  /** Whether its tiles are those of a picture. */
  readonly isPicture?: boolean;
  isHeld(page: PageName): boolean;
  /** The picture rests on this page from now on. */
  hold(page: PageName): void;
}

/** What is held of a tile, or what was, where `isHeld` says of each page whether it was here then. */
export type HeldOf = (said: Said, isHeld?: LayerInTime['isHeld']) => Shown | undefined;

/**
 * Finds what is held of a tile: at the level in time that is asked for, or else at the nearest one that is here.
 *
 * A finer level is always true. A coarser one is what was shown until now. In a layer that changes in one step that may be
 * of another age, so there no coarser one counts.
 *
 * Where one picture goes over into the next and only one of them is here, that one shows alone. It was there a moment ago,
 * or is about to be, and a coarser tile would be a blur in its place. Where each spot goes over by itself, neither can show
 * alone: the ground before tells nothing of a spot that never changed, and the usual look is that of another date.
 *
 * A tile of a picture that shows nothing at a date is not held then: the coarser tile over it is what shows there.
 */
export function heldIn(layer: LayerInTime): HeldOf {
  const { tiles, halved, date, goesOver, isPicture, hold } = layer;
  const coarsest = goesOver
    ? Math.max(halved, ...tiles.map(({ of }) => of?.entries.at(-1)?.halved ?? 0))
    : halved;
  const levels = Array.from({ length: coarsest + 1 }, (_, at) => (at <= halved ? halved - at : at));
  const wasShown = levelsShown(layer);
  return (said, isHeld = layer.isHeld) => {
    for (const level of levels) {
      const shown = shownIn(said, level, date);
      const pages = shown ? [...pagesOf(shown)] : [];
      if (!shown || !pages.every((page) => isHeld(page))) continue;
      if (isPicture && shown === NOTHING) continue;
      if (level > halved && pages.length === 0 && !wasShown(level, isHeld)) continue;
      for (const page of pages) hold(page);
      return shown;
    }
    const alone = isPicture && oneOf(shownIn(said, halved, date), isHeld);
    if (alone) hold(alone.page);
    return alone ? { now: alone } : undefined;
  };
}

/** Of two grids that a tile is between, the one that is held. */
function oneOf(shown: Shown | undefined, isHeld: LayerInTime['isHeld']) {
  const both = shown?.next && !shown.next.bySpot ? [shown.now, shown.next.grid] : [];
  return both.flatMap((grid) => (typeof grid === 'object' && isHeld(grid.page) ? [grid] : []))[0];
}

/**
 * Says of a level in time whether the picture showed it until now: whether every page that it names there is held.
 *
 * It matters for a tile that the level covers or leaves empty. No page tells of that, so without a word from its
 * neighbours an empty tile would stand where the coarse look knows better.
 */
function levelsShown(layer: LayerInTime): (level: number, isHeld: LayerInTime['isHeld']) => boolean {
  const { tiles, date, hold } = layer;
  const known = new Map<number, boolean>();
  return (level, isHeld) => {
    const isNow = isHeld === layer.isHeld;
    const found = isNow ? known.get(level) : undefined;
    if (found !== undefined) return found;
    const pages = tiles.flatMap((said) => {
      const shown = shownIn(said, level, date);
      return shown ? [...pagesOf(shown)] : [];
    });
    const isShown = pages.length > 0 && pages.every((page) => isHeld(page));
    if (isShown) for (const page of pages) hold(page);
    if (isNow) known.set(level, isShown);
    return isShown;
  };
}
