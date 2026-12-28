import { beforeAll, describe, expect, test } from 'vitest';
import type { AddressOf, Entries } from '../../contract/directory.ts';
import { apartAt } from '../../contract/heights.ts';
import type { Id } from '../../contract/names.ts';
import { faultsOnWay, openedIn } from '../../contract/opened.ts';
import type { Outside } from '../../contract/outside.ts';
import { unpacked } from '../../contract/page-file.ts';
import { nameAt, type PageName, tileOver } from '../../contract/pages.ts';
import { compassAt, wayTo } from '../../contract/plane.ts';
import { FACES, type Tile } from '../../contract/tiles.ts';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import type { Block } from '../../cook/block.ts';
import { requestsTo } from '../../cook/directory/reach.ts';
import type { InRelease } from '../../cook/directory/reader.ts';
import { GLOBE } from '../../cook/map/entries.ts';
import gates from '../gates.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { type Cooked, coarser, cooked, entriesAt, fileOf, smallWorld } from './cooked.ts';
import { laidIn } from './laid.ts';
import { spotUnder } from './shapes.ts';

const { requests: MOST } = gates['23'];

/**
 * Counts requests as whoever loads a world makes them. It holds the root and the page of the thing that a link names.
 * At each turn it asks for all that it has heard of so far, all at once, and reads what comes.
 */
async function turnsTo({ block, directory, shelf }: Cooked, chosen: Id): Promise<Map<PageName, number>> {
  const turns = new Map<PageName, number>();
  /** Asks for a page of the directory. One that nobody made is no page, and answers nothing. */
  const ask = async <Sort extends keyof Entries>(address: InRelease<Sort>, turn: number) => {
    const name = await nameAt({ ...address, release: directory.release } as AddressOf<Sort>);
    if (!shelf.has(name)) return [];
    if (!turns.has(name)) turns.set(name, turn);
    return entriesAt(directory, address);
  };

  await ask({ holds: 'root' }, 0);
  const [entry] = await ask<'thing'>({ holds: 'thing', of: chosen }, 0);
  const heardOf: PageName[] = [];
  await ask({ holds: 'cover', of: chosen }, 1);
  for (const holds of ['times', 'names'] as const) {
    const [first] = await ask<'times' | 'names'>({ holds, piece: 0 }, 1);
    for (const { piece } of first?.further ?? []) await ask({ holds, piece }, 2);
  }
  for (const outside of [...(entry?.way ?? []), ...(entry?.standIns ?? [])]) {
    if (outside.inside !== undefined) turns.set(outside.inside, 1);
    for (const { page } of outside.maps.flatMap(({ outlines = [] }) => outlines)) turns.set(page, 1);
    for (const { part, tile } of [...pagesOfTiles(outside), ...pagesOfHeights(block, outside)]) {
      for (const { cuts } of await ask<'tiles'>({ holds: 'tiles', of: outside.id, part, tile }, 1)) {
        heardOf.push(...cuts.flatMap((cut) => ('page' in cut ? [cut.page] : [])));
      }
    }
  }
  for (const page of heardOf) if (!turns.has(page)) turns.set(page, 2);
  return turns;
}

/** The address of every page of the directory that may speak of the tiles of a thing. A loader asks for those in view. */
function pagesOfTiles({ maps }: Outside): { part: string; tile: Tile }[] {
  return maps.flatMap(({ name: part, finest }) => {
    const tiles = Array.from({ length: finest + 1 }, (_, level) => {
      const across = 2 ** level;
      return FACES.flatMap((_, face) => {
        return Array.from({ length: across * across }, (_, at) => {
          return { face, level, x: at % across, y: Math.floor(at / across) };
        });
      });
    }).flat();
    return pagesOver(tiles, part);
  });
}

/**
 * The address of every page of the directory that may speak of the heights of a ground. They go down to levels at which a
 * globe has millions of tiles, so only those are asked for that places close together on the ground lie in.
 */
function pagesOfHeights(block: Block, { id, ground }: Outside): { part: string; tile: Tile }[] {
  const laid = laidIn(block).find(({ ground }) => ground.of === id);
  if (!laid || !ground?.heights) return [];
  const { middle, radius } = laid;
  const tiles = Array.from({ length: ground.heights.finest + 1 }, (_, level) => {
    // The coarser the level, the further its heights reach past the edge of the ground. A page speaks of all the quarters
    // of a tile that has heights, so it is there as far as those of the level before.
    const reach = ground.across / 2 + 3 * apartAt(radius, level - 1);
    const steps = Array.from({ length: 65 }, (_, at) => (at / 32 - 1) * reach);
    return steps.flatMap((east) => {
      return steps.map((north) => spotUnder(wayTo(compassAt(middle), [east, north], radius), level).tile);
    });
  }).flat();
  // Each face of the globe has a page, also those that lie on its far side.
  return pagesOver([...GLOBE, ...tiles], ground.name);
}

/** The pages of the directory that speak of some tiles, each once. */
function pagesOver(tiles: readonly Tile[], part: string): { part: string; tile: Tile }[] {
  return [...new Map(tiles.map(tileOver).map((tile) => [JSON.stringify(tile), { part, tile }])).values()];
}

const CASES: readonly [string, () => World][] = [
  ['the small world', smallWorld],
  ...WORLDS.map((name): [string, () => World] => [`world ${name}`, () => coarser(tinyWorld(name), 4)]),
];

describe.each(CASES)('in %s', (_, worldOf) => {
  let world: Cooked;
  beforeAll(async () => {
    world = await cooked(worldOf());
  });

  test('every page is reached in two requests one after another, and the cook counts the same', async () => {
    const fewest = new Map<PageName, number>();
    for (const id of world.block.things) {
      for (const [name, turn] of await turnsTo(world, id)) {
        fewest.set(name, Math.min(turn, fewest.get(name) ?? turn));
      }
    }
    expect([...fewest.keys()].sort()).toEqual([...world.shelf.names()].sort());
    expect(Math.max(...fewest.values())).toBe(MOST);
    const counted = await requestsTo(world.directory, world.block.things);
    expect([...counted].sort()).toEqual([...fewest].sort());
  });

  test('the two pages that a link names show whether its view fits the release', async () => {
    const { release, journeys } = world.world;
    const [root] = await entriesAt(world.directory, { holds: 'root' });
    const wayTo = async (of: Id) => (await entriesAt(world.directory, { holds: 'thing', of }))[0]?.way ?? [];
    const { firstView } = release;
    for (const view of [firstView, ...journeys.flatMap(({ stops }) => stops.map(({ view }) => view))]) {
      expect(root && openedIn(view, root.release)).toEqual({ value: view });
      expect(faultsOnWay(view, await wayTo(view.chosen))).toEqual([]);
    }
    // The root of the tree lies in nothing, and still has a page that says what it is.
    for (const chosen of world.block.things) {
      expect(faultsOnWay({ ...firstView, chosen, pin: { follows: 'body' } }, await wayTo(chosen))).toEqual(
        [],
      );
    }
  });

  test('the root of the release alone tells whether a link to the root of the tree fits', async () => {
    const [root] = await entriesAt(world.directory, { holds: 'root' });
    if (!root) throw new Error('A release has a root.');
    const { release, first } = root;
    // Every way begins at the root of the tree, and that to the thing of the first view does as well.
    const [top] = first.way;
    const view: View = { ...release.firstView, chosen: world.block.root, pin: { follows: 'body' } };
    expect(openedIn(view, release)).toEqual({ value: view });
    expect(faultsOnWay(view, top ? [top] : [])).toEqual([]);
    for (const layer of release.layers) {
      expect(openedIn({ ...view, layers: [layer] }, release).faults).toBeUndefined();
    }
    expect(openedIn({ ...view, layers: ['votes'] }, release).faults?.map(({ path }) => path)).toEqual([
      ['layers', 'votes'],
    ]);
  });

  test('the first page of what lies in a thing takes one request from the page of that thing', async () => {
    for (const id of world.block.things) {
      const [entry] = await entriesAt(world.directory, { holds: 'thing', of: id });
      const inside = entry?.way.at(-1)?.inside;
      expect(inside === undefined).toBe(world.block.children(id).length === 0);
      if (inside !== undefined) expect((await turnsTo(world, id)).get(inside)).toBe(1);
    }
  });
});

test('the root is no larger for a globe with four times as many tiles', async () => {
  const [coarse, fine] = await Promise.all([2, 1].map(async (times) => cooked(coarser(smallWorld(), times))));
  if (!coarse || !fine) throw new Error('Both of them were cooked.');
  const [few, many] = [coarse, fine].map(({ record }) => {
    return record.makings.filter(({ sort }) => sort === 'tile').flatMap(({ pages }) => pages).length;
  }) as [number, number];
  expect(many).toBeGreaterThan(1.5 * few);
  expect(await sizeOfRoot(fine)).toBe(await sizeOfRoot(coarse));
});

test('the root is no larger for a world with a thousand more things and happenings', async () => {
  const world = smallWorld();
  const [thing] = world.things.filter(({ id }) => id === 'block:small/tower');
  const [happening] = world.happenings;
  if (!thing || !happening) throw new Error('The small world has both.');
  const more = Array.from({ length: 500 }, (_, at) => at);
  const crowded = await cooked({
    ...world,
    things: [
      ...world.things,
      ...more.map((at) => ({
        ...thing,
        id: `block:small/town-${at}`,
        parent: 'block:small/tower',
        rank: 1 + (at % 90),
      })),
    ],
    happenings: [...world.happenings, ...more.map((at) => ({ ...happening, id: `block:small/fire-${at}` }))],
  });
  expect(await sizeOfRoot(crowded)).toBe(await sizeOfRoot(await cooked(world)));
  const [names] = await entriesAt(crowded.directory, { holds: 'names', piece: 0 });
  expect(names?.further).toHaveLength(7);
  const requests = await requestsTo(crowded.directory, crowded.block.things);
  expect(Math.max(...requests.values())).toBe(MOST);
  expect([...requests.keys()].sort()).toEqual([...crowded.shelf.names()].sort());
});

/** How many bytes the root holds, before it is packed. */
async function sizeOfRoot({ directory, shelf }: Cooked): Promise<number> {
  const { value } = await unpacked(
    fileOf(shelf, await nameAt({ release: directory.release, holds: 'root' })),
  );
  return value?.length ?? 0;
}
