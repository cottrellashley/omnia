import { acrossGrid, asDifferences, LOOK_PIXELS } from '../../contract/grids.ts';
import type { EarlierLooks } from '../../contract/looks.ts';
import type { Id } from '../../contract/names.ts';
import type { Child, CoarseEntry, Outside } from '../../contract/outside.ts';
import { VERSION } from '../../contract/pages.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { contentPage, type PageFile } from '../page.ts';
import { inKiB } from '../words.ts';
import type { CoarseToHold } from './coarse-picture.ts';
import { counted, emptyGrids, type Looks } from './looks.ts';

/** A child as its parent is to hold it: its outside, and of each map on its ground the coarse look and the coarse picture. */
export interface ChildToHold {
  readonly outside: Outside;
  readonly looks: readonly Looks[];
  readonly pictures: readonly CoarseToHold[];
  /** Where the looks of its maps on earlier dates stand. */
  readonly earlier: readonly EarlierLooks[];
}

/** The page with all that lies directly in a thing, as it is seen from outside. */
export function pageOfChildren(of: Id, children: readonly ChildToHold[]): Promise<PageFile> {
  const grids = emptyGrids();
  const entries = children.map(({ outside, looks, pictures, earlier }): Child => {
    const placeOf = (grid: Uint8Array) => grids.add(asDifferences(grid, acrossGrid(LOOK_PIXELS)));
    const told = pictures.map(({ map, grid, land, tone }): CoarseEntry => {
      const onFaces = land?.map((face) => ('grid' in face ? { grid: placeOf(face.grid) } : face));
      return { map, grid: placeOf(grid), ...(onFaces && { land: onFaces }), ...(tone && { tone }) };
    });
    return {
      outside,
      looks: looks.flatMap(({ entries, grids: all }) => entries.map((entry) => counted(entry, all, grids))),
      ...(told.length > 0 && { pictures: told }),
      ...(earlier.length > 0 && { earlier }),
    };
  });
  const [count, ofGrids] = [entries.length, grids.all.length];
  return contentPage(
    { contract: VERSION, holds: 'outsides', of, entries: count, grids: ofGrids },
    entries,
    grids.all,
  );
}

const MOST_KIB = limits.line.firstPage.atMostKiB;

/** What is wrong with the page of the children of a thing where it is too large. It names the largest of them first. */
export async function tooLarge(
  of: Id,
  children: readonly ChildToHold[],
  { file }: PageFile,
): Promise<string | undefined> {
  if (file.length <= MOST_KIB * 1024) return undefined;
  const alone = await Promise.all(
    children.map(async (child) => {
      const { file } = await pageOfChildren(of, [child]);
      return { id: child.outside.id, bytes: file.length };
    }),
  );
  const byWeight = alone
    .toSorted((a, b) => b.bytes - a.bytes)
    .map(({ id, bytes }) => `  ${inKiB(bytes)}  "${id}"`);
  return [
    `What "${of}" holds of the things in it takes ${inKiB(file.length)}, and it may take no more than ${MOST_KIB} KiB.`,
    'Whoever chooses one of them waits for this page. Each of them takes, by itself:',
    ...byWeight,
    'Give the maps of the largest fewer layers. Or put some of the things into one of their own.',
  ].join('\n');
}
