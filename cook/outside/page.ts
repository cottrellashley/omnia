import type { Id } from '../../contract/names.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import { VERSION } from '../../contract/pages.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import type { MapWithKeys } from '../map/draw.ts';
import { contentPage, type PageFile } from '../page.ts';
import { emptyGrids, looksOf } from './looks.ts';

/** A child as its parent is to hold it: its outside, and the maps on its ground with the keys of their coarse looks. */
export interface ChildToHold {
  readonly outside: Outside;
  readonly maps: readonly MapWithKeys[];
}

/** The page with all that lies directly in a thing, as it is seen from outside. */
export function pageOfChildren(of: Id, children: readonly ChildToHold[]): Promise<PageFile> {
  const grids = emptyGrids();
  const entries = children.map(({ outside, maps }): Child => {
    const looks = maps.flatMap((map) => {
      return map.sheets.flatMap((sheet, at) => looksOf(map, sheet, map.looks[at] ?? [], grids));
    });
    return { outside, looks };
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
    'Give the maps of the largest fewer layers, or fewer dates. Or put some of the things into one of their own.',
  ].join('\n');
}

function inKiB(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}
