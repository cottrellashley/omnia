import { describe, expect, test } from 'vitest';
import { type TileEntry, tilesByKey } from '../../contract/directory.ts';
import type { Id } from '../../contract/names.ts';
import { type PageAddress, type PageName, tileOver } from '../../contract/pages.ts';
import { NO_PLATE } from '../../contract/places.ts';
import type { Tile } from '../../contract/tiles.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { pagesOf } from '../../engine/brain/cuts.ts';
import type { Said } from '../../engine/brain/entries.ts';
import { heldIn } from '../../engine/brain/held.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { isSettled, type Plan, type TiledLayer } from '../../engine/plan/plan.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, type Held, knownIn, NOTHING_HELD, quarterOver, withAll } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * What the ground shows right after a change of pace. The pace sets the level in time that a layer is read at, and the
 * grids of the new one have not come yet. What was sharp a moment ago stays sharp until they do.
 */

/** Each change of pace, as so many times a pace of the lot. */
const CHANGES = [
  { change: 'a pause', from: 1, to: 0 },
  { change: 'a start', from: 0, to: 1 },
  { change: 'ten times slower', from: 1, to: 0.1 },
  { change: 'ten times faster', from: 0.1, to: 1 },
] as const;

/**
 * So many views are drawn for each change, and more of them until so many tiles were caught that stand at another level in
 * time than the one that the new pace asks for. Few views have such a tile, and some have a hundred.
 */
const [VIEWS, AT_MOST, ENOUGH] = [200, 2000, 10];

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const block = blockOf(finelyMapped(world));
  const saidOn = new Map<readonly TileEntry[], ReturnType<typeof tilesByKey>>();
  const layersThere = world.parts.flatMap((part) => (part.kind === 'map on a globe' ? part.layers : []));

  /** A view of mapped ground that shows every layer there is. */
  function viewOfAll(lots: Lots): View {
    return { ...lots.viewOfGround(), layers: layersThere.map(({ name }) => name) };
  }

  function heldWhole(view: View): Held {
    let held = NOTHING_HELD;
    for (let plan = planIn(held, view); !isSettled(plan); plan = planIn(held, view)) {
      held = withAll(held, plan.needs);
    }
    return held;
  }

  function planIn(held: Held, view: View): Plan {
    return planOf(knownIn(block, held), view, WINDOW);
  }

  test.for(CHANGES)(
    'after $change no tile falls back, and each shows what is so at the date',
    ({ from, to }) => {
      const lots = lotsOf(world, 151n);
      const count = { tiles: 0, 'at another level in time': 0, 'of a layer that changes in one step': 0 };
      const isEnough = () => count['at another level in time'] > ENOUGH;
      for (let at = 0; at < VIEWS || (at < AT_MOST && !isEnough()); at += 1) {
        const [view, daysASecond] = [viewOfAll(lots), 10 ** lots.between(6, 12)];
        const atPace = (times: number) => ({ days: Math.trunc(daysASecond * times), nanoseconds: 0 });
        const before = { ...view, pace: atPace(from) };
        const held = heldWhole(before);
        const last = planIn(held, before);
        const plan = planIn(held, { ...view, pace: atPace(to) });
        const words = `${JSON.stringify(before)}, and then ${atPace(to).days} days a second`;
        const needs = new Set(plan.needs.flatMap((need) => ('tile' in need ? [need.tile] : [])));
        const restsOn = new Set(plan.restsOn.pages);
        const shownBefore = new Map(tilesOf(last).map((one) => [one.key, one]));
        for (const { key, of, layer, seen } of tilesOf(plan)) {
          const { tile, shown, over, behind } = seen;
          const steps = layersThere.find(({ name }) => name === layer.layer)?.change !== 'grows';
          const named = (tile: Tile, halved: number) => namedAt(of, layer, tile, halved, view.date);
          // The picture asks for the level in time that suits its pace, whatever it shows until that is here.
          for (const page of named(tile, layer.halved)) {
            expect(held.pages.has(page) || needs.has(page), `${key} in ${words}`).toBe(true);
          }
          const finest = named(tile, 0).join();
          const wasRead = shownBefore.get(key)?.layer.halved ?? 0;
          // In a layer that changes in one step, a coarser level in time may name a page of another age.
          const isOfAnotherAge = steps && named(tile, wasRead).join() !== finest;
          if (!isOfAnotherAge) expect(shown && !over, `${key} falls back in ${words}`).toBe(true);
          if (layer.counts < 1 && !steps)
            expect(behind, `${key} has nothing behind it in ${words}`).toBeDefined();
          for (const [shows, tileShown] of [
            [shown, over ?? tile],
            [behind, tile.level > 0 ? quarterOver(tile) : tile],
          ] as const) {
            const pages = shows ? [...pagesOf(shows)] : [];
            if (pages.length === 0) continue;
            const levels = [0, 1, 2].filter((halved) => named(tileShown, halved).join() === pages.join());
            expect(levels.length, `${key} shows what nobody names in ${words}`).toBeGreaterThan(0);
            if (steps) expect(Math.min(...levels), `${key} in ${words}`).toBeLessThanOrEqual(layer.halved);
            for (const page of pages) expect(restsOn, words).toContain(page);
          }
          count.tiles += 1;
          if (named(tile, layer.halved).some((page) => !held.pages.has(page))) {
            count['at another level in time'] += 1;
            if (steps) count['of a layer that changes in one step'] += 1;
          }
        }
      }
      expect(count.tiles).toBeGreaterThan(2000);
      expect(count['at another level in time']).toBeGreaterThan(ENOUGH);
    },
  );

  /** The pages that the directory names for what a tile shows at a date, at a level in time. */
  function namedAt(of: Id, { map, layer, plate }: TiledLayer, tile: Tile, halved: number, date: ExactDate) {
    const { name: release } = world.release;
    const address: PageAddress = { release, holds: 'tiles', of, part: map, tile: tileOver(tile) };
    const entries = block.tilesIn(address);
    const said = saidOn.get(entries) ?? tilesByKey(entries);
    saidOn.set(entries, said);
    const entry = said({ layer, plate: plate ?? NO_PLATE, tile, halved });
    const at = entry?.cuts.findLastIndex(({ from }) => compareDates(from, date) <= 0) ?? -1;
    const [cut, next] = [entry?.cuts[at], entry?.cuts[at + 1]];
    return [cut, cut?.blends ? next : undefined].flatMap((cut): PageName[] => {
      return cut && 'page' in cut ? [cut.page] : [];
    });
  }
});

/*
 * Ice that came and went between two keys. The finest level in time names the grids of a tile, and the next one keeps
 * none of those keys, so there the tile is empty. No page tells whether that was shown until now. Its neighbours do.
 */
describe('a tile that is empty at a coarser level in time', () => {
  const day = (day: number): ExactDate => ({ day, nanoseconds: 0 });

  function tileWith(x: number, ...cuts: readonly TileEntry['cuts'][]): Said {
    const tile = { face: 0, level: 2, x, y: 0 };
    const entries = cuts.map((cuts, halved) => ({ layer: 'ice', tile, halved, cuts, end: day(20) }));
    return { missing: [], of: { isCut: true, entries } };
  }

  const grids = (name: string): TileEntry['cuts'] => [
    { from: day(0), blends: true, page: `${name} at first`, bytes: 1 },
    { from: day(10), page: `${name} at last`, bytes: 1 },
  ];
  const [ice, neighbour] = [
    tileWith(0, grids('ice'), [{ from: day(0), nothing: true }]),
    tileWith(1, grids('neighbour'), grids('coarser neighbour')),
  ];

  /** What the tile shows at a pace that asks for the finest level, while some pages are held. */
  function shownWhile(held: readonly PageName[]) {
    return heldIn({
      tiles: [ice, neighbour],
      halved: 0,
      date: day(5),
      goesOver: true,
      isHeld: (page) => held.includes(page),
      hold: () => {},
    })(ice);
  }

  test('does not stand for grids that are on their way, unless that level was shown until now', () => {
    // Without an answer the tile over it stands in, which is coarse and true.
    expect(shownWhile([])).toBeUndefined();
    expect(shownWhile(['neighbour at first', 'neighbour at last'])).toBeUndefined();
    const nothing = shownWhile(['coarser neighbour at first', 'coarser neighbour at last']);
    expect(nothing && [...pagesOf(nothing)]).toEqual([]);
    const grid = shownWhile(['ice at first', 'ice at last']);
    expect(grid && [...pagesOf(grid)]).toEqual(['ice at first', 'ice at last']);
  });
});

/** Every tile of a plan, under a name that is the same in each plan of one place. */
function tilesOf({ globes }: Plan) {
  return globes.flatMap(({ of, layers }) => {
    return layers.flatMap((layer) => {
      return layer.tiles.map((seen) => {
        const { face, level, x, y } = seen.tile;
        const key = [of, layer.map, layer.layer, layer.plate, face, level, x, y].join(' ');
        return { key, of, layer, seen };
      });
    });
  });
}
