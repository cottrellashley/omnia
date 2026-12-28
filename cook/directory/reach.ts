import type { Entries } from '../../contract/directory.ts';
import type { LivesOutside } from '../../contract/lives.ts';
import type { Id } from '../../contract/names.ts';
import type { Outside } from '../../contract/outside.ts';
import { nameAt, type PageName } from '../../contract/pages.ts';
import { livesPagesOf, type TileInPiece } from '../lives/walk.ts';
import type { Directory, InRelease } from './reader.ts';
import { tilePagesOf } from './tiles.ts';

/**
 * How many requests, one after another, it takes to have each page of a release.
 *
 * It starts from what everybody has: the root, and the page of the thing that is chosen. A link names the release and
 * the thing, so both are asked for at once. Whatever those two name, or give the address of, takes one request, and
 * whatever that names takes two. Requests that need not wait for each other count as one.
 *
 * What stands on the ground is asked for by its place. `standing` gives the tiles of the coarsest level that a view can
 * ask for and find something in.
 */
export async function requestsTo(
  directory: Directory,
  things: readonly Id[],
  standing: (of: Id, lives: LivesOutside) => readonly TileInPiece[] = () => [],
): Promise<Map<PageName, number>> {
  const requests = new Map<PageName, number>();
  const maps = new Set<string>();
  const stood = new Set<Id>();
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
      for (const { tile, piece, entry } of await livesPagesOf(directory, of, on, standing(of, on))) {
        reach(await nameOf({ holds: 'lives', of, part: on.plate, tile, piece }), 1);
        for (const { page, models } of entry?.pages ?? []) {
          for (const link of [page, ...models.map((model) => model.page)]) reach(link, 2);
        }
      }
    }
  };

  await reachAt({ holds: 'root' }, 0);
  for (const holds of ['times', 'names'] as const) {
    const [first] = await reachAt({ holds, piece: 0 }, 1);
    for (const { piece } of first?.further ?? []) await reachAt({ holds, piece }, 2);
  }
  for (const of of things) {
    await reachAt({ holds: 'cover', of }, 1);
    const [entry] = await reachAt({ holds: 'thing', of }, 0);
    for (const outside of [...(entry?.way ?? []), ...(entry?.standIns ?? [])]) {
      if (outside.inside !== undefined) reach(outside.inside, 1);
      if (!stood.has(outside.id)) await reachLives(outside);
      for (const { outlines = [] } of outside.maps) for (const { page } of outlines) reach(page, 1);
      for (const [name, finest] of finestLevels(outside)) {
        const word = JSON.stringify([outside.id, name]);
        if (maps.has(word)) continue;
        maps.add(word);
        for (const { over: tile, entries = [] } of await tilePagesOf(directory, {
          of: outside.id,
          name,
          finest,
        })) {
          reach(await nameOf({ holds: 'tiles', of: outside.id, part: name, tile }), 1);
          for (const { cuts } of entries) for (const cut of cuts) if ('page' in cut) reach(cut.page, 2);
        }
      }
    }
  }
  return requests;
}

/**
 * The names under which the tiles of a thing stand in the directory, each with the finest level there. The heights of a
 * ground stand under the name of that ground, and so does the map of its cover.
 */
function finestLevels({ maps, ground }: Outside): ReadonlyMap<string, number> {
  const levels = new Map(maps.map(({ name, finest }) => [name, finest]));
  if (!ground?.heights) return levels;
  return levels.set(ground.name, Math.max(ground.heights.finest, levels.get(ground.name) ?? 0));
}
