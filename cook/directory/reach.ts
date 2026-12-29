import type { Entries } from '../../contract/directory.ts';
import type { LivesOutside } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { Child, Outside } from '../../contract/outside.ts';
import { nameAt, type PageName } from '../../contract/pages.ts';
import type { Block } from '../block.ts';
import { livesPagesOf, type TileInPiece } from '../lives/walk.ts';
import type { Directory, InRelease } from './reader.ts';
import { addressOf, type MapToRead, tilePagesOf } from './tiles.ts';

/**
 * How many requests, one after another, it takes to have each page of a release.
 *
 * It starts from what everybody has: the root, and the page of the thing that is chosen. A link names the release and
 * the thing, so both are asked for at once. Whatever those two name, or give the address of, takes one request, and
 * whatever that names takes two. Requests that need not wait for each other count as one.
 *
 * The page of a thing names every material that the thing and its ground are made of. So the address of the page for
 * each is known by then. One that nothing is made of has its page as well, for whoever knows its name.
 *
 * What stands on the ground is asked for by its place. `standing` gives the tiles of the coarsest level that a view can
 * ask for and find something in.
 *
 * One page of content names others: that with all that lies in a thing names the coarse looks on earlier dates. `inside`
 * opens it.
 */
export async function requestsTo(
  directory: Directory,
  { things, materials }: Pick<Block, 'things' | 'materials'>,
  inside: (page: PageName) => Promise<readonly Child[]>,
  standing: (of: Id, lives: LivesOutside) => Promise<readonly TileInPiece[]> = async () => [],
): Promise<Map<PageName, number>> {
  const requests = new Map<PageName, number>();
  const maps = new Set<string>();
  const stood = new Set<Id>();
  const opened = new Set<PageName>();
  const reach = (page: PageName, after: number) => {
    requests.set(page, Math.min(after, requests.get(page) ?? after));
  };
  const nameOf = (address: InRelease<keyof Entries>) => {
    return nameAt({ ...address, release: directory.release });
  };
  const reachAt = async <Sort extends keyof Entries>(address: InRelease<Sort>, after: number) => {
    reach(await nameOf(address), after);
    const { value = [] } = await directory.read(address);
    return value;
  };

  /** The address of each page for what stands on the ground follows from the outside, whatever its level is. */
  const reachLives = async ({ id: of, lives = [] }: Outside) => {
    stood.add(of);
    for (const on of lives) {
      for (const { tile, piece, entry } of await livesPagesOf(directory, of, on, await standing(of, on))) {
        reach(await nameOf({ holds: 'lives', of, part: on.plate, tile, piece }), 1);
        for (const { page, models } of entry?.pages ?? []) {
          for (const link of [page, ...models.map((model) => model.page)]) reach(link, 2);
        }
      }
    }
  };

  const reachInside = async (page: PageName) => {
    reach(page, 1);
    if (opened.has(page)) return;
    opened.add(page);
    for (const { earlier = [] } of await inside(page)) {
      for (const link of earlier.flatMap(({ levels }) => levels.flat())) reach(link.page, 2);
    }
  };

  await reachAt({ holds: 'root' }, 0);
  for (const holds of ['times', 'names'] as const) {
    const [first] = await reachAt({ holds, piece: 0 }, 1);
    for (const { piece } of first?.further ?? []) await reachAt({ holds, piece }, 2);
  }
  for (const part of materials) {
    for (const { steps } of await reachAt({ holds: 'material', part }, 1)) {
      for (const { page } of steps) reach(page, 2);
    }
  }
  for (const of of things) {
    await reachAt({ holds: 'cover', of }, 1);
    const [entry] = await reachAt({ holds: 'thing', of }, 0);
    for (const outside of [...(entry?.way ?? []), ...(entry?.standIns ?? [])]) {
      if (outside.inside !== undefined) await reachInside(outside.inside);
      if (outside.known !== undefined) reach(outside.known, 1);
      if (!stood.has(outside.id)) await reachLives(outside);
      if (outside.catalogue) reach(outside.catalogue.page, 1);
      for (const { outlines = [] } of outside.maps) for (const { page } of outlines) reach(page, 1);
      if (outside.climate !== undefined) reach(outside.climate, 1);
      if (outside.typical !== undefined) reach(outside.typical, 1);
      for (const map of tiledIn(outside)) {
        const word = JSON.stringify([map.of, map.name]);
        if (maps.has(word)) continue;
        maps.add(word);
        for (const page of await tilePagesOf(directory, map)) {
          reach(await nameOf(addressOf(map, page)), 1);
          for (const { cuts } of page.entries ?? []) {
            for (const cut of cuts) if ('page' in cut) reach(cut.page, 2);
          }
        }
      }
    }
  }
  return requests;
}

/**
 * All of a thing that has tiles in the directory, each with the finest level there. The picture of a map can go further
 * down than its layers. The heights of a ground stand under the name of that ground, and so does the map of its cover.
 */
export function tiledIn({ id: of, maps, ground }: Outside): readonly MapToRead[] {
  const tiled = new Map(
    maps.map(({ name, finest, picture, pieces }): [string, MapToRead] => {
      return [name, { of, name, finest: Math.max(finest, picture?.finest ?? 0), pieces }];
    }),
  );
  if (ground?.heights) {
    const { name, heights } = ground;
    const cover = tiled.get(name);
    const finest = Math.max(heights.finest, cover?.finest ?? 0);
    tiled.set(name, { of, name, finest, pieces: cover?.pieces });
  }
  return [...tiled.values()];
}
