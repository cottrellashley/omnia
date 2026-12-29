import { describe, expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import type { LivesEntry } from '../../contract/lives.ts';
import type { PageAddress } from '../../contract/pages.ts';
import type { Tile } from '../../contract/tiles.ts';
import { piecesOver } from '../../contract/tiles-by-date.ts';
import { isNamed } from '../../engine/brain/named.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { cookedLives } from '../cook/stays.ts';
import { townsfolk, wideCity } from '../cook/town.ts';
import { pagesOn } from '../run/host.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { knownFrom } from './cooked.ts';

/*
 * Which pages of the directory are there is known here, because the cook has just written them. Whatever the brain reads
 * out of all of them about any one has to be so. `tests/cook/entries.test.ts` does the same for maps that are cut by date.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 4);
  const { name: release } = world.release;

  test('the pages of things and of tiles that are held say of each other whether they are there', async () => {
    const all = await cooked(world);
    const [pages, known] = await Promise.all([pagesOn(all.shelf), knownFrom(all)]);
    const count = { there: 0, 'not there': 0 };
    const expectSaid = (address: PageAddress) => {
      const isThere = pages.has(keyOf({ address }));
      expect(isNamed(known, address), JSON.stringify(address)).toBe(isThere);
      count[isThere ? 'there' : 'not there'] += 1;
      return isThere;
    };
    for (const { id: of } of world.things) {
      expectSaid({ release, holds: 'thing', of });
      for (const map of known.outside(of)?.maps ?? []) {
        for (const { piece } of piecesOver(map, FACES[0] as Tile)) {
          const dated = piece !== undefined && { piece };
          // Where a tile has no page, neither has anything in it. So the quarters of those that have one are enough.
          for (let tiles = FACES; tiles.length > 0; ) {
            tiles = tiles.flatMap((tile) => {
              return expectSaid({ release, holds: 'tiles', of, part: map.name, tile, ...dated })
                ? inIt(tile)
                : [];
            });
          }
        }
      }
    }
    expectSaid({ release, holds: 'thing', of: 'block:nobody/knows' });
    expectSaid({
      release,
      holds: 'tiles',
      of: world.release.firstView.chosen,
      part: 'no map',
      tile: FACES[0] as Tile,
    });
    expect(Math.min(...Object.values(count))).toBeGreaterThan(10);
  });
});

test.each([
  ['a town', () => townsfolk(30_000)],
  ['a city that is cut by date where the tiles are wide', wideCity],
])(
  'the pages for what stands in %s say of each other whether they are there, but for the coarsest level',
  async (_, standing) => {
    const { directory, outside } = await cookedLives(standing());
    const entries = new Map(directory.map(({ address, entries }) => [keyOf({ address }), entries[0]]));
    const lives = (of: string, part: string, tile: Tile, piece: number) => {
      const address: PageAddress = {
        release: directory[0]?.address.release ?? '',
        holds: 'lives',
        of,
        part,
        tile,
        piece,
      };
      return (entries.get(keyOf({ address })) as LivesEntry | undefined) ?? 'none';
    };
    const known = { lives, outside: () => ({ lives: [outside] }) } as unknown as Known;
    const count = { there: 0, 'not there': 0, 'nobody says so': 0 };
    for (const { address } of directory) {
      const { face, level, x, y } = address.tile as Tile;
      // The tile itself, the three beside it in the tile over it, and all in it.
      const beside = [0, 1, 2, 3].map((at) => ({ face, level, x: x ^ (at & 1), y: y ^ (at >> 1) }));
      for (const tile of [...beside, ...inIt({ face, level, x, y })]) {
        const other = { ...address, tile };
        const [isThere, isSaid] = [entries.has(keyOf({ address: other })), isNamed(known, other)];
        if (tile.level === outside.coarsest && isThere && !isSaid) count['nobody says so'] += 1;
        else {
          expect(isSaid, JSON.stringify(other)).toBe(isThere);
          count[isThere ? 'there' : 'not there'] += 1;
        }
      }
    }
    expect(count.there).toBeGreaterThan(50);
    expect(count['not there']).toBeGreaterThan(100);
    expect(count['nobody says so']).toBeLessThan(count.there / 10);
  },
);

test('the heights of a ground that no map covers have pages down to their own finest level', () => {
  const from = { day: 0, nanoseconds: 0 };
  /** Each tile whose place across is even has heights, down to level 5. */
  const tiles = (_: string, part: string, over: Tile): readonly TileEntry[] | undefined => {
    if (part !== 'ground') return undefined;
    return inIt(over)
      .flatMap(inIt)
      .map((tile) => ({
        layer: 'heights',
        tile,
        halved: 0,
        cuts: [tile.x % 2 === 0 ? { from, page: 'a'.repeat(32), bytes: 1 } : { from, nothing: true }],
        end: { day: 1, nanoseconds: 0 },
      })) as readonly TileEntry[];
  };
  const ground = { name: 'ground', heights: { coarsest: 3, finest: 5 } };
  const known = { outside: () => ({ maps: [], ground }), tiles } as unknown as Known;
  const isSaid = (part: string, level: number) => {
    const tile = { face: 0, level, x: 4, y: 6 };
    return isNamed(known, { release: 'any', holds: 'tiles', of: 'block:any/hill', part, tile });
  };
  expect([2, 3, 4, 5].map((level) => isSaid('ground', level))).toEqual([true, true, false, false]);
  expect(isSaid('another', 3)).toBe(false);
});

const FACES: readonly Tile[] = [0, 1, 2, 3, 4, 5].map((face) => ({ face, level: 0, x: 0, y: 0 }));

/** The quarters of a tile. */
function inIt({ face, level, x, y }: Tile): Tile[] {
  return [0, 1, 2, 3].map((at) => ({ face, level: level + 1, x: 2 * x + (at & 1), y: 2 * y + (at >> 1) }));
}
