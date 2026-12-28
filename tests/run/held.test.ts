import { beforeAll, describe, expect, test } from 'vitest';
import { NUMBERS_IN_TILE } from '../../contract/grids.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Pools } from '../../engine/draw/draw.ts';
import type { CookedPage } from '../../engine/load/fetcher/cooked.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import { StaysNumbers } from '../../engine/plan/lives.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { HeldPages, PLACES as REAL_PLACES } from '../../engine/run/held.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { platedWorld } from '../brain/plated.ts';
import { type PageOfTown, townOnBall } from '../brain/town.ts';
import { lotsOf, WINDOW } from '../brain/views.ts';
import { townsfolk } from '../cook/town.ts';

/* The room for the pages. The pools on the chip are made up, and keep whatever is written to them. */

const PLACES = { tiles: 1024, pictures: 256, outsides: 4, heights: 8, stays: 8, directory: 2 ** 20 };

/** What a fetcher adds to such a page: the faces of its buildings, and what those of one building share. */
const BUILT = { faces: new Uint8Array(10 * 32), solids: new Uint8Array(3 * 16), seen: 8, many: 10, high: 12 };

/** What was written to the slots of some pools. */
interface Written {
  readonly pools: Pools;
  readonly tables: Map<number, Uint8Array>;
}

function madeUpPools(): Written {
  const tables = new Map<number, Uint8Array>();
  const keeps = { write: (slot: number, table: Uint8Array) => tables.set(slot, table) };
  const grids = { pool: { write: () => undefined }, across: 1 };
  const forgets = { write: () => undefined };
  const pools = { tiles: grids, looks: grids, stays: keeps, faces: forgets, solids: forgets };
  return { pools: pools as unknown as Pools, tables };
}

describe('pages with what stands on the ground', () => {
  let pages: readonly (readonly [PageName, PageOfTown])[];
  beforeAll(async () => {
    pages = [...(await townOnBall(townsfolk(8_000))).pages];
    expect(pages.length).toBeGreaterThan(PLACES.stays + 1);
  });

  function letIn(held: HeldPages, [page, content]: readonly [PageName, PageOfTown]): number {
    const wanted = { page, bytes: content.bytes, holds: 'stays' as const };
    return held.letIn(page, wanted, { ...content, buildings: BUILT, cover: [] } as unknown as CookedPage);
  }

  /** Whether each of these pages stands on the chip, in the slot that the engine says. */
  function areOnChip(held: HeldPages, { tables }: Written, some: typeof pages): boolean[] {
    return some.map(([page, { stays }]) => tables.get(held.stays(page) ?? -1) === stays.table);
  }

  test('wait until there is a chip, and go to it right away when there is one', () => {
    const held = new HeldPages('town', PLACES);
    const [first, second, third, ...rest] = pages.slice(0, PLACES.stays + 1);
    for (const page of [first, second]) letIn(held, page as (typeof pages)[number]);
    const chip = madeUpPools();
    held.onto(chip.pools);
    letIn(held, third as (typeof pages)[number]);
    const three = pages.slice(0, 3);
    expect(areOnChip(held, chip, three)).toEqual([true, true, true]);
    expect(new Set(three.map(([page]) => held.stays(page))).size).toBe(3);
    // One more than there is room for: the one that was in use the longest time ago has gone, and its slot is taken.
    for (const page of rest) letIn(held, page);
    expect(held.count.stays).toBe(PLACES.stays);
    expect(areOnChip(held, chip, pages.slice(0, PLACES.stays + 1)).filter((is) => is)).toHaveLength(
      PLACES.stays,
    );
  });

  test('are asked for again where the chip is lost that they stood on', () => {
    const held = new HeldPages('town', PLACES);
    const [first, second] = [madeUpPools(), madeUpPools()];
    held.onto(first.pools);
    const [one, other] = pages as [(typeof pages)[number], (typeof pages)[number]];
    letIn(held, one);
    held.onto(undefined);
    expect(held.has(one[0])).toBe(false);
    letIn(held, other);
    held.onto(second.pools);
    letIn(held, one);
    expect(areOnChip(held, second, [one, other])).toEqual([true, true]);
  });

  test('wait together with the tiles in no more memory than there is for it', () => {
    const held = new HeldPages('town', PLACES);
    const grid = new Uint8Array(NUMBERS_IN_TILE);
    const most = limits.memory.page.waitingMiB * 2 ** 20;
    let waits = 0;
    for (const page of pages.slice(0, PLACES.stays)) {
      letIn(held, page);
      waits += page[1].stays.table.byteLength + BUILT.faces.byteLength + BUILT.solids.byteLength;
    }
    for (let at = 0; at < PLACES.tiles; at += 1) {
      const page = `tile ${at}` as unknown as PageName;
      const wanted = { page, bytes: 0 };
      if (!held.hasPlaceFor(page, wanted)) break;
      held.letIn(page, wanted, { grid } as unknown as CookedPage);
      waits += grid.byteLength;
    }
    expect(waits).toBeLessThanOrEqual(most);
    expect(waits).toBeGreaterThan(most - 2 * NUMBERS_IN_TILE);
    held.onto(madeUpPools().pools);
    expect(held.hasPlaceFor('another', { page: 'another' as unknown as PageName, bytes: 0 })).toBe(true);
  });

  test('a worker that only plans never fills the waiting room for a chip', () => {
    const held = new HeldPages('town', PLACES, undefined, false);
    const grid = new Uint8Array(NUMBERS_IN_TILE);
    for (let at = 0; at < PLACES.tiles; at += 1) {
      const page = `tile ${at}` as PageName;
      held.letIn(page, { page, bytes: 0 }, { grid } as unknown as CookedPage);
    }
    expect(held.count.tiles).toBe(PLACES.tiles);
    for (const page of pages.slice(0, PLACES.stays)) letIn(held, page);
    expect(held.count.stays).toBe(PLACES.stays);
  });

  test('have a row for a shader where they are on the chip, and none where they are not', () => {
    const [one, other] = pages as [(typeof pages)[number], (typeof pages)[number]];
    const numbers = new StaysNumbers(4);
    const seen = [one, other].map(([page, { header }]) => {
      return { page, tile: header.tile, many: header.entries, radius: 1, reached: 0, now: 0, sunk: 0 };
    });
    const near = { across: 0, up: 0, at: [0, 0, 0] };
    const axes = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    const pagesSeen = seen.map((page) => ({ ...page, near }));
    const stays = [
      { of: 'block:town', axes, metre: 1, comesOut: 1, least: 0, shortest: 0, pages: pagesSeen },
    ];
    const plan = { stays, things: [] } as unknown as Plan;
    numbers.take(plan, { stays: (page) => (page === other[0] ? 5 : undefined) });
    expect([numbers.rows.count, numbers.rowOf(one[0]), numbers.rowOf(other[0])]).toEqual([1, undefined, 0]);
    numbers.take(plan, { stays: () => 0 });
    expect([numbers.rows.count, numbers.rowOf(one[0]), numbers.rowOf(other[0])]).toEqual([2, 0, 1]);
  });
});

describe('pages of the directory', { timeout: 60_000 }, () => {
  /** What the directory says of the tiles at an address, as a page of the cook. */
  function pageAt(whole: Known, { of = '', part = '', tile }: PageAddress): CookedPage {
    const entries = (tile && whole.tiles(of, part, tile)) ?? [];
    return { entries, size: JSON.stringify(entries).length } as unknown as CookedPage;
  }

  test('all find a place that a picture needs of a globe with six maps, each with six plates of its own', () => {
    const { world, known } = platedWorld(6, 7n, 6);
    const whole = known(true);
    const { name: release } = world.release;
    const held = new HeldPages(release);
    const partly: Known = {
      ...whole,
      tiles(of, part, tile) {
        const isHeld = held.has(keyOf({ address: { release, holds: 'tiles', of, part, tile } }));
        return isHeld ? whole.tiles(of, part, tile) : undefined;
      },
    };
    const lots = lotsOf(world, 1301n);
    const counts: number[] = [];
    for (let at = 0; at < 30; at += 1) {
      const view = lots.viewOfGround();
      let asked = 1;
      while (asked > 0) {
        const plan = planOf(partly, view, WINDOW);
        held.start(plan.restsOn);
        const missing = plan.needs.flatMap((need) => ('directory' in need ? [need.directory] : []));
        const before = held.count.directory;
        for (const address of missing) held.letIn(keyOf({ address }), { address }, pageAt(whole, address));
        asked = missing.length;
        if (asked > 0) expect(held.count.directory, `${asked} pages find no place`).not.toBe(before);
        else counts.push(plan.restsOn.directory.filter(({ holds }) => holds === 'tiles').length);
      }
      expect(held.count.directory).toBeLessThanOrEqual(REAL_PLACES.directory);
    }
    expect(Math.max(...counts)).toBeGreaterThan(150);
  });
});
