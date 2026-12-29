import type { HearStays } from '../act/stays.ts';
import type { Opening } from '../act/threads.ts';
import type { CookedPage } from '../load/fetcher/cooked.ts';
import { shareAmong } from '../load/fetchers.ts';
import type { Parts } from './parts.ts';
import type { Screen } from './screen.ts';
import { wire } from './wire.ts';

/**
 * Joins a release to the workers that fetch its pages. Only a worker that draws needs a screen.
 */
export function partsFor(
  { release, first, deferForms }: Opening,
  fetchers: readonly MessagePort[],
  screen?: () => Screen | undefined,
  onStays?: HearStays,
): Parts {
  const { name, pages } = releaseAt(release);
  const views = first.flatMap(({ action }) => ('open' in action ? [action.open] : []));
  const link = views.at(-1);
  return wire({
    release: name,
    ...(link !== undefined && { link }),
    fetchersFor: (hear) => shareAmong<CookedPage>(fetchers, pages, hear),
    now: () => performance.timeOrigin + performance.now(),
    ...(screen && { screen }),
    ...(onStays && { onStays, ...(deferForms && { deferForms }) }),
  });
}

/**
 * The name of a release, and the address that its pages lie under. The cook leaves a release in a folder that bears its
 * name, with a folder of pages in it. The name has to be known, because the address of every page of the directory
 * begins with it, and that of the root as well. The revision that stands behind an address goes along to its pages.
 */
export function releaseAt(address: string): { readonly name: string; readonly pages: string } {
  const folder = new URL(address);
  if (!folder.pathname.endsWith('/')) folder.pathname += '/';
  const name = decodeURIComponent(folder.pathname.split('/').at(-2) ?? '');
  return { name, pages: new URL(`pages/${folder.search}`, folder).href };
}
