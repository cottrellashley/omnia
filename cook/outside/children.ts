import type { Child } from '../../contract/outside.ts';
import { contentIn, unpacked } from '../../contract/page-file.ts';
import type { PageName } from '../../contract/pages.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { MapToCut } from '../map/sheets.ts';
import type { Shelf } from '../shelf.ts';

/** What lies in a thing, out of the page that its outside names. Where that is not there, or cannot be read, nothing. */
export async function childrenOn(shelf: Shelf, page: PageName): Promise<readonly Child[]> {
  const file = shelf.read(page);
  const { value: bytes } = file ? await unpacked(file) : {};
  const { value: content } = bytes ? await contentIn(page, bytes) : {};
  return content && 'children' in content ? content.children : [];
}

/**
 * What is wrong with the way in which a page shares out the coarse looks of its children by date. On every date before
 * the page itself speaks of a map, some other page has to, at each level in time.
 */
export function looksOutOfOrder(children: readonly Child[], maps: readonly MapToCut[]): string[] {
  return children.flatMap(({ outside: { id }, earlier = [] }) => {
    return earlier.flatMap(({ map: name, until, levels }) => {
      const start = maps.find(({ map }) => map.of === id && map.name === name)?.lasts.from;
      const areWhole = levels.every((links) => {
        const starts = links.map(({ from }) => from);
        return start && starts[0] && compareDates(starts[0], start) === 0 && areInOrder([...starts, until]);
      });
      if (areWhole && levels.at(-1)?.length === 1) return [];
      return [`The pages with the coarse look of the map "${name}" of "${id}" leave out some of its dates.`];
    });
  });
}

/** Whether each of some dates is later than the one before it. */
export function areInOrder(dates: readonly ExactDate[]): boolean {
  return dates.every((date, at) => at === 0 || compareDates(dates[at - 1] as ExactDate, date) < 0);
}
