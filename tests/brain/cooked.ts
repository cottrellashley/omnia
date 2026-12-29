import type { ClimateHeld } from '../../contract/climate-page.ts';
import type { ThingEntry, TileEntry } from '../../contract/directory.ts';
import { HEIGHTS } from '../../contract/heights.ts';
import type { LivesEntry, Stays } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { LayerOutlines } from '../../contract/outlines.ts';
import type { Child, LookEntry, Outside } from '../../contract/outside.ts';
import type { HeightsHeader, PageLink, PageName, StaysHeader } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import type { WayDown } from '../../contract/way-down.ts';
import { tiledIn } from '../../cook/directory/reach.ts';
import { tilePagesOf } from '../../cook/directory/tiles.ts';
import { standsOn } from '../../cook/lives/stands.ts';
import { firstTiles, livesPagesOf } from '../../cook/lives/walk.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { HeightsHeld, Known, StaysHeld } from '../../engine/plan/known.ts';
import { shapesOf } from '../../engine/stages/ground/shapes.ts';
import { reachesIn } from '../../kit/templates/reaches.ts';
import { type Cooked, entriesAt, noMemory } from '../cook/cooked.ts';
import { opened } from '../cook/loader.ts';

/**
 * Answers the brain from the pages of a cooked world, as the loader will. It holds all of them, but for the pages of
 * tiles, of heights, of stays, of samples, of outlines, of coarse looks and of climates that are said to be missing.
 */
export async function knownFrom(
  { shelf, directory, world, block }: Cooked,
  isMissing: (page: PageName) => boolean = () => false,
): Promise<Known> {
  const things = new Map<Id, ThingEntry>();
  const outsides = new Map<Id, Outside>();
  const children = new Map<PageName, readonly Child[]>();
  const looks = new Map<PageName, readonly LookEntry[]>();
  const outlines = new Map<PageName, readonly LayerOutlines[]>();
  const climates = new Map<PageName, ClimateHeld>();
  const maps = new Set<string>();
  const tiles = new Map<string, readonly TileEntry[]>();
  const lives = new Map<string, LivesEntry>();
  const stays = new Map<PageName, StaysHeld>();
  const materials = new Map<string, readonly WayDown[]>();
  for (const part of block.materials) {
    materials.set(part, await entriesAt(directory, { holds: 'material', part }));
  }
  const heights = new Map<PageName, HeightsHeld>();
  const memory = noMemory();
  const keyOfLives = (of: Id, part: string, tile: Tile, piece: number) => {
    return keyOf({ address: { release: directory.release, holds: 'lives', of, part, tile, piece } });
  };
  const [root] = await entriesAt(directory, { holds: 'root' });
  if (!root) throw new Error('This release has no root.');
  const [firstNames] = await entriesAt(directory, { holds: 'names', piece: 0 });
  const names = [firstNames];
  for (const { piece } of firstNames?.further ?? []) {
    names[piece] = (await entriesAt(directory, { holds: 'names', piece }))[0];
  }
  for (const { id } of world.things) {
    const [entry] = await entriesAt(directory, { holds: 'thing', of: id });
    if (entry) things.set(id, entry);
    for (const outside of [...(entry?.way ?? []), ...(entry?.standIns ?? [])]) {
      if (outsides.has(outside.id)) continue;
      outsides.set(outside.id, outside);
      const warm = outside.climate === undefined ? undefined : await opened(shelf, outside.climate);
      if (warm && 'climate' in warm) climates.set(outside.climate ?? '', warm.climate);
      const page = outside.inside === undefined ? undefined : await opened(shelf, outside.inside);
      if (page && 'children' in page) {
        children.set(outside.inside ?? '', page.children);
        const earlier = page.children.flatMap(({ earlier = [] }) => earlier);
        for (const { page } of earlier.flatMap(({ levels }) => levels.flat())) {
          const content = await opened(shelf, page);
          if ('looks' in content) looks.set(page, content.looks);
        }
      }
      for (const { page } of outside.maps.flatMap(({ outlines = [] }) => outlines)) {
        const content = await opened(shelf, page);
        if ('layers' in content) outlines.set(page, content.layers);
      }
      for (const map of tiledIn(outside)) {
        const { name } = map;
        maps.add(JSON.stringify([outside.id, name]));
        for (const { over, piece, entries, fault } of await tilePagesOf(directory, map)) {
          if (!entries) throw new Error(fault);
          tiles.set(JSON.stringify([outside.id, name, over, piece]), entries);
          for (const page of entries.flatMap(({ layer, cuts }) => (layer === HEIGHTS ? cuts : []))) {
            const content = 'page' in page ? await opened(shelf, page.page) : undefined;
            if (content && 'numbers' in content) heights.set((page as PageLink).page, heldHeights(content));
          }
        }
      }
      for (const on of outside.lives ?? []) {
        const first = await firstTiles(block, standsOn, memory, outside.id, on);
        for (const { tile, piece, entry } of await livesPagesOf(directory, outside.id, on, first)) {
          if (!entry) continue;
          lives.set(keyOfLives(outside.id, on.plate, tile, piece), entry);
          for (const { page } of entry.pages) {
            const content = stays.has(page) ? undefined : await opened(shelf, page);
            if (content && 'stays' in content) stays.set(page, heldStays(content));
          }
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
    looks: (page) => (isMissing(page) ? undefined : looks.get(page)),
    outlines: (page) => (isMissing(page) ? undefined : outlines.get(page)),
    climate: (page) => (isMissing(page) ? undefined : climates.get(page)),
    // The ground that is made by rules has tests of its own.
    typical: () => undefined,
    knownGround: () => undefined,
    here: () => undefined,
    tiles(of, map, over, piece) {
      if (!maps.has(JSON.stringify([of, map]))) return undefined;
      // Where the cook writes no page, each tile looks like the one over it. The loader says so with an empty one.
      return tiles.get(JSON.stringify([of, map, over, piece])) ?? [];
    },
    lives: (of, plate, tile, piece) => lives.get(keyOfLives(of, plate, tile, piece)) ?? 'none',
    stays: (page) => (isMissing(page) ? undefined : stays.get(page)),
    material: (name) => materials.get(name),
    heights: (page) => (isMissing(page) ? undefined : heights.get(page)),
    names: (piece) => names[piece],
    isHeld: (page) => shelf.has(page) && !isMissing(page),
  };
}

/** What the brain asks about a page of heights. */
export function heldHeights({
  header,
  numbers,
}: {
  readonly header: HeightsHeader;
  readonly numbers: Uint16Array<ArrayBuffer>;
}): HeightsHeld {
  return { header, most: numbers.reduce((most, number) => Math.max(most, number), 0), numbers };
}

/** What the brain asks about a page of what stands on the ground. */
export function heldStays<Page extends { readonly header: StaysHeader; readonly stays: Stays }>(
  page: Page,
): Page & StaysHeld {
  const reaches = reachesIn(page.stays);
  return { ...page, far: reaches.far, high: reaches.high, shapeOf: shapesOf(page.stays, reaches) };
}
