import { type StaysPage, sizeOfStep, stepOfSize } from '../../contract/lives.ts';
import type { PageLink } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { addSpan, type ExactDate, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import { lastsOf, type StaysOnPage } from './pages.ts';
import { reachesOf, tilesReached } from './place.ts';
import type { Carried } from './standing.ts';
import { heightsOf, type Reaching, Tree } from './tree.ts';

/**
 * Some pages of stays, with all that the directory needs to know of them. It is plain data, so it can be kept in a file, and
 * whoever has it needs neither the pages nor the recipes to write the directory.
 */
export interface ListedLives {
  /** Every tile that one of them stands in or reaches into, and all that those lie in. A tile comes after the one over it. */
  readonly tiles: readonly Tile[];
  readonly pages: readonly ListedPage[];
}

export interface ListedPage {
  /** What the directory says of it wherever it names it. */
  readonly entry: StaysPage;
  readonly kept: number;
  /** The tiles of the level that it is kept at that its stays stand in or reach into, by their places in the list. */
  readonly own: readonly number[];
  /** All such tiles of any level, with the heights of the ground under those stays. */
  readonly reached: readonly (readonly [tile: number, lowest: number, highest: number])[];
}

/** Says of some pages of stays what the directory needs to know. */
export function listed(
  { radius }: Pick<Carried, 'radius'>,
  onPages: readonly StaysOnPage[],
  { start }: { readonly start: ExactDate },
): ListedLives {
  const tree = new Tree();
  const placed = onPages.map((page) => {
    const reaches = page.stays.flatMap((stay) => {
      return reachesOf(stay, radius).map((reach): Reaching => ({ ...reach, height: stay.height }));
    });
    const own = new Set(
      reaches.flatMap((one) => tilesReached(one, page.kept).map((tile) => tree.numberOf(tile))),
    );
    return { page, reaches, own: [...own] };
  });
  // Every tile that may have a page has a number now, so each page can say which of them it is named in.
  const pages = placed.map(({ page, reaches, own }): ListedPage => {
    const reached = [...tree.reachedBy(reaches)].map(([tile, heights]) => [tile, ...heights] as const);
    return { entry: entryOf(page, start), kept: page.kept, own, reached };
  });
  return { tiles: tree.tiles(), pages };
}

/** What the directory says of a page wherever it names it. */
function entryOf(page: StaysOnPage, start: ExactDate): StaysPage {
  const { during, stays, tile } = page;
  let [from, to, longest, largest, reach] = [during.to, during.from, 0n, 0, 0];
  for (const stay of stays) {
    if (stay.from < from) from = stay.from;
    if (stay.to > to) to = stay.to;
    const lasts = lastsOf(stay);
    if (lasts && toNanoseconds(lasts) > longest) longest = toNanoseconds(lasts);
    largest = Math.max(largest, stay.size);
    reach = Math.max(reach, stay.reach);
  }
  if (from < during.from) from = during.from;
  if (to > during.to) to = during.to;
  const [standsFor] = stays.map(({ standsFor }) => standsFor);
  const models = new Map(stays.flatMap(({ model }) => (model ? [[model.page, linkOf(model)]] : [])));
  return {
    ...linkOf(page),
    tile,
    heights: heightsOf(stays),
    dates: { from: addSpan(start, spanOf(from)), to: addSpan(start, spanOf(to)) },
    largest: sizeOfStep(stepOfSize(largest)),
    reach: upToMillimetres(reach),
    ...(stays.every(lastsOf) && { longest: spanOf(longest) }),
    ...(standsFor !== undefined && { standsFor }),
    models: [...models.values()],
  };
}

/** A length that says no less than it should, in few digits. */
function upToMillimetres(length: number): number {
  return Math.ceil(length * 1000) / 1000;
}

function linkOf({ page, bytes }: PageLink): PageLink {
  return { page, bytes };
}
