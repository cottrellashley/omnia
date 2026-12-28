import type { LivesOutside } from '../../contract/lives.ts';
import type { Release } from '../../contract/release.ts';
import type { DirectoryPage, PageFile } from '../page.ts';
import { inTurns } from '../work/turns.ts';
import { sharedOut } from './cut.ts';
import { directoryOfLives } from './directory.ts';
import { pageOfStays, placed } from './pages.ts';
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
}

/** Makes the pages of all that stands on a plate, and their directory. On a plate with nothing there is nothing to make. */
export async function livesOn(
  carried: Carried,
  release: Pick<Release, 'name' | 'start' | 'present' | 'calendar'>,
): Promise<Lives | undefined> {
  if (carried.standing.length === 0) return undefined;
  // What stands in for others goes as they come out, so it has pages of its own that go with it.
  const apart = [...Map.groupBy(placed(carried, release), ({ standsFor }) => standsFor).values()].map(
    sharedOut,
  );
  const crowds = apart.flatMap(({ crowds }) => crowds);
  refuseCrowds(carried.of, crowds, release);
  const leaves = apart.flatMap(({ leaves }) => leaves);
  const onPages = await inTurns(leaves, AT_ONCE, (leaf) => pageOfStays(carried, leaf));
  const { outside, pages } = directoryOfLives(carried, onPages, release);
  return { outside, pages: onPages.map(({ file }) => file), directory: pages };
}
