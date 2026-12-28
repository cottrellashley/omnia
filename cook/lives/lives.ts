import type { LivesOutside } from '../../contract/lives.ts';
import type { Release } from '../../contract/release.ts';
import type { DirectoryPage, PageFile } from '../page.ts';
import { leavesOf } from './cut.ts';
import { directoryOfLives } from './directory.ts';
import { pageOfStays, placed } from './pages.ts';
import type { Carried } from './standing.ts';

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
  release: Pick<Release, 'name' | 'start' | 'present'>,
): Promise<Lives | undefined> {
  if (carried.standing.length === 0) return undefined;
  const onPages = [];
  for (const leaf of leavesOf(placed(carried, release))) onPages.push(await pageOfStays(carried, leaf));
  const { outside, pages } = directoryOfLives(carried, onPages, release);
  return { outside, pages: onPages.map(({ file }) => file), directory: pages };
}
