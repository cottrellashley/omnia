import type { ThingEntry, TileEntry } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { FACES, type Tile } from '../../contract/tiles.ts';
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
        for (const over of tilesOver(finest)) {
          const { value } = await directory.read({ holds: 'tiles', of: outside.id, part: name, tile: over });
          // Where the cook writes no page, each tile looks like the one over it. The loader says so with an empty one.
          tiles.set(JSON.stringify([outside.id, name, over]), value ?? []);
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
    tiles: (of, map, over) => tiles.get(JSON.stringify([of, map, over])),
    lives: () => {
      throw new Error(
        'Something stands on the ground of this world. Only `town.ts` answers for that so far.',
      );
    },
    stays: () => undefined,
    isHeld: (page) => shelf.has(page) && !isMissing(page),
  };
}

/** Every tile by which a page of the directory can be named. The finest tiles are told two levels above their own. */
function tilesOver(finest: number): Tile[] {
  return Array.from({ length: Math.max(1, finest - 1) }, (_, level) => {
    const across = 2 ** level;
    return FACES.flatMap((_, face) => {
      return Array.from({ length: across * across }, (_, at) => {
        return { face, level, x: at % across, y: Math.floor(at / across) };
      });
    });
  }).flat();
}
