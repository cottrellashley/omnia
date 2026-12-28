import type { Opening } from '../act/threads.ts';
import type { CookedPage } from '../load/fetcher/cooked.ts';
import { shareAmong } from '../load/fetchers.ts';
import type { Parts } from './parts.ts';
import { wire } from './wire.ts';

/** Joins the parts for a release that a page opens, with a port to each worker that fetches pages. */
export function partsFor({ release, first }: Opening, fetchers: readonly MessagePort[]): Parts {
  const { name, pages } = releaseAt(release);
  const links = first.flatMap(({ action }) => ('open' in action ? [action.open.chosen] : []));
  const link = links.at(-1);
  return wire({
    release: name,
    ...(link !== undefined && { link }),
    fetchersFor: (hear) => shareAmong<CookedPage>(fetchers, pages, hear),
    now: () => performance.timeOrigin + performance.now(),
  });
}

/**
 * The name of a release, and the address that its pages lie under. The cook leaves a release in a folder that bears its
 * name, with a folder of pages in it. The name has to be known, because the address of every page of the directory
 * begins with it, and that of the root as well.
 */
export function releaseAt(address: string): { readonly name: string; readonly pages: string } {
  const folder = address.endsWith('/') ? address : `${address}/`;
  const name = decodeURIComponent(new URL(folder).pathname.split('/').at(-2) ?? '');
  return { name, pages: new URL('pages/', folder).href };
}
