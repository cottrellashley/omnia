import type { ThingEntry, TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { tilePagesOf } from '../../cook/directory/tiles.ts';
import type { Known } from '../../engine/plan/known.ts';
import { type Cooked, entriesAt } from '../cook/cooked.ts';
import { opened } from '../cook/loader.ts';

/**
 * Answers the brain from the pages of a cooked world, as the loader will. It holds all of them, but for the pages of
 * tiles that are said to be missing.
 */
export async function knownFrom(
  { shelf, directory, world }: Cooked,
  isMissing: (page: PageName) => boolean = () => false,
): Promise<Known> {
  const things = new Map<Id, ThingEntry>();
  const outsides = new Map<Id, Outside>();
  const children = new Map<PageName, readonly Child[]>();
  const maps = new Set<string>();
  const tiles = new Map<string, readonly TileEntry[]>();
  const [root] = await entriesAt(directory, { holds: 'root' });
  if (!root) throw new Error('This release has no root.');
  for (const { id } of world.things) {
    const [entry] = await entriesAt(directory, { holds: 'thing', of: id });
    if (entry) things.set(id, entry);
    for (const outside of [...(entry?.way ?? []), ...(entry?.standIns ?? [])]) {
      if (outsides.has(outside.id)) continue;
      outsides.set(outside.id, outside);
      const page = outside.inside === undefined ? undefined : await opened(shelf, outside.inside);
      if (page && 'children' in page) children.set(outside.inside ?? '', page.children);
      for (const { name, finest } of outside.maps) {
        maps.add(JSON.stringify([outside.id, name]));
        for (const { over, entries = [] } of await tilePagesOf(directory, { of: outside.id, name, finest })) {
          tiles.set(JSON.stringify([outside.id, name, over]), entries);
        }
      }
    }
  }
  return {
    release: root.release,
    thing: (id) => things.get(id) ?? 'none',
    outside: (id) => outsides.get(id),
    outsideFrom: (of) => ({ directory: { release: root.release.name, holds: 'thing', of } }),
    children: (inside) => children.get(inside),
    tiles(of, map, over) {
      if (!maps.has(JSON.stringify([of, map]))) return undefined;
      // Where the cook writes no page, each tile looks like the one over it. The loader says so with an empty one.
      return tiles.get(JSON.stringify([of, map, over])) ?? [];
    },
    lives: () => {
      throw new Error(
        'Something stands on the ground of this world. Only `town.ts` answers for that so far.',
      );
    },
    stays: () => undefined,
    isHeld: (page) => shelf.has(page) && !isMissing(page),
  };
}
