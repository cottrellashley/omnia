import type { PageName } from '../../contract/pages.ts';
import type { Window } from '../../contract/view.ts';
import type { Shelf } from '../../cook/shelf.ts';
import { openRelease } from './release.ts';

/** A page of a world, and whether it is one of the directory. */
export interface PageRead {
  readonly name: PageName;
  readonly isOfDirectory: boolean;
}

/** The window of a laptop. The first view of our own universe rests on the same pages in any other, from a phone to a wall. */
const SIZE = { across: 2880, down: 1620 };
const A_WINDOW: Window = { ...SIZE, quality: { ...SIZE, pictures: 60 }, beat: 0 };

/**
 * All the pages that the first picture of a world rests on, in the order in which the engine comes to know of them. Each
 * names the next ones. So whoever does not know the list has to wait for one after the other.
 */
export async function pagesOfOpening(shelf: Shelf, release: string): Promise<readonly PageRead[]> {
  const read: PageRead[] = [];
  const { known, planned } = await openRelease(shelf, release, (name, isOfDirectory) => {
    read.push({ name, isOfDirectory });
  });
  await planned(known.release.firstView, A_WINDOW);
  return read;
}
