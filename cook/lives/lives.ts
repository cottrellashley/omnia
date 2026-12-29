import type { LivesOutside } from '../../contract/lives.ts';
import type { PageName } from '../../contract/pages.ts';
import type { Release } from '../../contract/release.ts';
import type { DirectoryPage, PageFile } from '../page.ts';
import { inTurns } from '../work/turns.ts';
import { sharedOut } from './cut.ts';
import { directoryOfLives } from './directory.ts';
import { type ListedLives, listed } from './listed.ts';
import { pageOfStays, placed } from './pages.ts';
import { coarsestAsked } from './place.ts';
import type { Carried } from './standing.ts';
import { refuseCrowds } from './unfit.ts';

/** So many pages are packed at once. The packing goes on beside the thread of the cook. */
const AT_ONCE = 8;

/** All that the cook makes of what stands on one plate of a body. */
export interface Lives {
  readonly outside: LivesOutside;
  /** The pages of stays, and the pages of the directory that lead to them. */
  readonly pages: readonly PageFile[];
  readonly directory: readonly DirectoryPage[];
  /** The names of the pages of stays that lie on the shelf already. */
  readonly there: readonly PageName[];
}

type Dates = Pick<Release, 'start' | 'present' | 'calendar'>;

/** Makes the pages of all that stands on a plate, and their directory. On a plate with nothing there is nothing to make. */
export async function livesOn(
  carried: Carried,
  release: Dates & Pick<Release, 'name'>,
): Promise<Lives | undefined> {
  const { standing, made = [] } = carried;
  const own = standing.length > 0 ? [await pagesOfStays(carried, release)] : [];
  const lists = [...own.map(({ list }) => list), ...made];
  if (lists.length === 0) return undefined;
  const { outside, pages: directory } = directoryOfLives(carried, lists, release);
  const there = made.flatMap(({ pages }) => pages.map(({ entry }) => entry.page));
  return { outside, pages: own.flatMap(({ files }) => files), directory, there };
}

/** The pages of all that stands on a plate, and what a directory needs to know of them. */
export async function pagesOfStays(
  carried: Carried,
  release: Dates,
): Promise<{ readonly files: readonly PageFile[]; readonly list: ListedLives }> {
  // What stands in for others goes as they come out, so it has pages of its own that go with it.
  const coarsest = coarsestAsked(carried.radius);
  const apart = [...Map.groupBy(placed(carried, release), ({ standsFor }) => standsFor).values()].map(
    (stays) => sharedOut(stays, coarsest),
  );
  const crowds = apart.flatMap(({ crowds }) => crowds);
  refuseCrowds(carried.of, crowds, release);
  const leaves = apart.flatMap(({ leaves }) => leaves);
  const onPages = await inTurns(leaves, AT_ONCE, (leaf) => pageOfStays(carried, leaf));
  return { files: onPages.map(({ file }) => file), list: listed(carried, onPages, release) };
}
