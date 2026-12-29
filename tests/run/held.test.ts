import { beforeAll, describe, expect, test } from 'vitest';
import { onGrid } from '../../contract/climate-page.ts';
import { NUMBERS_IN_TILE } from '../../contract/grids.ts';
import type { PageAddress, PageName } from '../../contract/pages.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { CookedPage } from '../../engine/load/fetcher/cooked.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import { StaysNumbers } from '../../engine/plan/lives.ts';
import type { Plan, StaysPageSeen, StaysSeen } from '../../engine/plan/plan.ts';
import { HeldPages, PLACES as REAL_PLACES } from '../../engine/run/held.ts';
import { NOTHING_CHANGES } from '../../engine/stages/surface/grids.ts';
import { reachesIn } from '../../kit/templates/reaches.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { platedWorld } from '../brain/plated.ts';
import { type PageOfTown, townOnBall } from '../brain/town.ts';
import { lotsOf, WINDOW } from '../brain/views.ts';
import { townsfolk } from '../cook/town.ts';
import { madeUpPools, type Written } from './made-up-pools.ts';

/* The room for the pages. The pools on the chip are made up, and keep whatever is written to them. */

const PLACES = {
  tiles: 1024,
  pictures: 256,
  outsides: 4,
  heights: 8,
  stays: 8,
  specimens: 4,
  catalogues: 1,
  directory: 2 ** 20,
};

/** What a fetcher adds to such a page: the faces of its buildings, and what those of one building share. */
const BUILT = { faces: new Uint8Array(10 * 32), solids: new Uint8Array(3 * 16), seen: 8, many: 10, high: 12 };

type PageAndName = readonly [PageName, PageOfTown];

describe('pages with what stands on the ground', () => {
  let pages: readonly PageAndName[];
  beforeAll(async () => {
    pages = [...(await townOnBall(townsfolk(8_000))).pages];
    expect(pages.length).toBeGreaterThan(PLACES.stays + 1);
  });

  function letIn(held: HeldPages, [page, content]: PageAndName, buildings = BUILT): number {
    const wanted = { page, bytes: content.bytes, holds: 'stays' as const };
    const reaches = reachesIn(content.stays);
    const cooked = { ...content, reaches, buildings, cover: [] };
    return held.letIn(page, wanted, cooked as unknown as CookedPage);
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

  test('a slot reused by cover gets a new table but no write for buildings', () => {
    const held = new HeldPages('town', { ...PLACES, stays: 1 });
    const chip = madeUpPools();
    const written: number[] = [];
    const solids = {
      ...chip.pools.solids,
      write: (slot: number) => {
        written.push(slot);
      },
    };
    held.onto({ ...chip.pools, solids });
    const [one, two] = pages as [PageAndName, PageAndName];
    letIn(held, one);
    const slot = held.stays(one[0]);
    expect(written).toEqual([slot]);
    held.start({ directory: [], pages: [] });
    letIn(held, two, { ...BUILT, many: 0, seen: 0, high: 0, solids: new Uint8Array(0) });
    expect(held.stays(two[0])).toBe(slot);
    expect(areOnChip(held, chip, [two])).toEqual([true]);
    expect(written).toEqual([slot]);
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

  test('go on in time from whatever stood in their place, and are told how far what stands in for them had gone', () => {
    const { world, known } = platedWorld(1, 7n, 1);
    const held = new HeldPages(world.release.name, PLACES);
    const root: PageAddress = { release: world.release.name, holds: 'root' };
    const first = known(true).thing(world.release.firstView.chosen);
    const entries = [{ release: world.release, first }];
    held.letIn(keyOf({ address: root }), { address: root }, { entries, size: 9 } as unknown as CookedPage);
    const [before, after, late, another] = pages as [PageAndName, PageAndName, PageAndName, PageAndName];
    /** Shows a picture with one page in it, while something is still coming out. */
    const show = (page: PageName, says: Partial<StaysPageSeen>) => {
      const stays = [{ pages: [{ page, ...says }] }] as unknown as readonly StaysSeen[];
      held.start({ directory: [], pages: [before[0], page] }, true, stays);
    };
    held.begin(1000);
    letIn(held, before);
    show(before[0], { instead: [after[0]] });
    held.begin(1300);
    letIn(held, after);
    letIn(held, late);
    // The first one came 0.3 s ago, and the page of the next date takes its place. Nothing stood in that of the other.
    expect([before, after, late].map(([page]) => held.known?.late?.get(page))).toEqual([0.3, 0.3, 0]);
    show(late[0], { gone: 0.4 });
    expect([late, another].map(([page]) => held.known?.gone?.get(page))).toEqual([0.4, undefined]);

    // Once nothing is coming out any more, all of it was there all along, and so is whatever takes its place.
    held.start({ directory: [], pages: [late[0]] });
    expect([held.known?.gone?.size, held.known?.late?.size]).toEqual([0, 0]);
    show(late[0], { instead: [another[0]], gone: 0.4 });
    letIn(held, another);
    expect(held.known?.late?.get(another[0])).toBeUndefined();
    // Where both stand in for others, the second has gone as far as the first had.
    expect(held.known?.gone?.get(another[0])).toBe(0.4);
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

describe('tiles of a picture', () => {
  const [colour, ground] = [new Uint8Array(16), new Uint8Array(4)];
  const letIn = (held: HeldPages, page: string, times?: Uint8Array<ArrayBuffer>) => {
    const wanted = { page: page as PageName, bytes: 9, holds: 'picture' as const };
    const picture = { colour, ground, ...(times && { times }) };
    held.letIn(wanted.page, wanted, { picture } as unknown as CookedPage);
  };

  test('tell in each slot what changes with the date, and that nothing does where a page does not say', () => {
    const held = new HeldPages('picture', { ...PLACES, pictures: 2 });
    const [first, second] = [madeUpPools(), madeUpPools()];
    held.onto(first.pools);
    const told = new Uint8Array([1, 2, 3, 4]);
    letIn(held, 'silent');
    letIn(held, 'telling', told);
    const [silent, telling] = ['silent', 'telling'].map((page) => held.picture(page as PageName));
    expect(first.times).toEqual([
      [silent, NOTHING_CHANGES],
      [telling, told],
    ]);
    // The next page that does not say takes the slot of the first, and all of that stands there already.
    held.start({ directory: [], pages: [] });
    letIn(held, 'silent too');
    expect(first.times).toHaveLength(2);
    // But the slot of a page that did say has to be cleared.
    letIn(held, 'silent as well');
    expect(first.times.slice(2)).toEqual([[telling, NOTHING_CHANGES]]);
    // Nothing stands on another chip yet.
    held.onto(second.pools);
    letIn(held, 'silent');
    expect(second.times).toHaveLength(1);
  });
});

describe('pages of matter', () => {
  const NAMES = ['one', 'two', 'three', 'four', 'five'] as const;
  const letIn = (held: HeldPages, page: PageName) => {
    const content = { header: { holds: 'specimen' }, specimen: page };
    return held.letIn(page, { page, bytes: 9, holds: 'specimen' }, content as unknown as CookedPage);
  };

  test('stay in the memory of the page, and the one that was in use the longest time ago goes first', () => {
    const held = new HeldPages('matter', PLACES);
    held.onto(madeUpPools().pools);
    expect(held.specimens).toEqual([]);
    // Nothing of them is sent to the chip before a picture shows them.
    for (const page of NAMES.slice(0, PLACES.specimens)) expect(letIn(held, page)).toBe(0);
    expect(held.specimens.map(({ key }) => key)).toEqual(NAMES.slice(0, PLACES.specimens));
    expect(held.count.specimens).toBe(PLACES.specimens);
    held.start({ directory: [], pages: ['one'] });
    letIn(held, 'five');
    expect(NAMES.filter((page) => held.specimen(page))).toEqual(['one', 'three', 'four', 'five']);
    // A chip that is lost takes none of them along.
    held.onto(undefined);
    expect(held.count.specimens).toBe(PLACES.specimens);
  });

  test('say where the ways down from a material lead, and a host that has no such page is at fault', () => {
    const { world, known } = platedWorld(1, 7n, 1);
    const release = world.release.name;
    const held = new HeldPages(release, PLACES);
    const letInAt = (address: PageAddress, entries: readonly unknown[]) => {
      held.letIn(keyOf({ address }), { address }, { entries, size: 9 } as unknown as CookedPage);
    };
    const first = known(true).thing(world.release.firstView.chosen);
    letInAt({ release, holds: 'root' }, [{ release: world.release, first }]);
    const ways = [{ state: 'fired', names: [], steps: [] }];
    letInAt({ release, holds: 'material', part: 'clay' }, ways);
    // The brain asks only for a material that a thing is made of, and the cook writes a page for each of those.
    const felt: PageAddress = { release, holds: 'material', part: 'felt' };
    expect(held.nothingAt(keyOf({ address: felt }), felt)).toBe(false);
    expect(['clay', 'felt'].map((name) => held.known?.material(name))).toEqual([ways, undefined]);
  });
});

describe('pages with the lights of a catalogue', () => {
  const lights = new Float32Array(8);
  const letIn = (held: HeldPages, page: PageName) => {
    const content = { header: { holds: 'catalogue' }, lights };
    return held.letIn(page, { page, bytes: 9, holds: 'catalogue' }, content as unknown as CookedPage);
  };

  test('stay in the memory of the page, and make room for the next one once no picture rests on them', () => {
    const held = new HeldPages('sky', { ...PLACES, catalogues: 2 });
    held.onto(madeUpPools().pools);
    // They go to the chip with the first picture that shows them, and not before.
    for (const page of ['one', 'two']) expect(letIn(held, page)).toBe(0);
    expect(held.count.catalogues).toBe(2);
    expect(held.catalogue('one')).toBe(lights);
    held.start({ directory: [], pages: ['one'] });
    letIn(held, 'three');
    expect(['one', 'two', 'three'].map((page) => held.catalogue(page) !== undefined)).toEqual([
      true,
      false,
      true,
    ]);
    // A chip that is lost takes none of them along.
    held.onto(undefined);
    expect(held.count.catalogues).toBe(2);
  });

  test('find no place while pictures rest on as many as there is room for', () => {
    const held = new HeldPages('sky', PLACES);
    letIn(held, 'one');
    const next = { page: 'two', bytes: 9, holds: 'catalogue' } as const;
    held.start({ directory: [], pages: ['one'] });
    expect(held.hasPlaceFor('two', next)).toBe(false);
    held.start({ directory: [], pages: [] });
    expect(held.hasPlaceFor('two', next)).toBe(true);
  });
});

test('a page with a climate is known by its name, and lies in the room of what a thing holds', () => {
  const { world, known } = platedWorld(1, 7n, 1);
  const { name: release, firstView } = world.release;
  const held = new HeldPages(release, PLACES);
  const root = { address: { release, holds: 'root' } } as const;
  const first = known(true).thing(firstView.chosen);
  const entries = [{ release: world.release, first }];
  held.letIn(keyOf(root), root, { entries, size: 9 } as unknown as CookedPage);
  const climate = onGrid({ maps: [{ coldest: [[-3]], warmest: [[21]], rain: [[640]] }] });
  const header = { contract: 0, holds: 'climate', of: firstView.chosen, entries: 1 } as const;
  expect(held.known?.climate('warm')).toBeUndefined();
  // Nothing of it goes to the chip before a picture shows it.
  expect(held.letIn('warm', { page: 'warm', bytes: 9, holds: 'climate' }, { header, climate })).toBe(0);
  expect(held.known?.climate('warm')).toBe(climate);
  expect(held.count.outsides).toBe(1);
  expect(held.known?.looks('warm')).toBeUndefined();
});

test('the known ground of a globe is there once its page is, and is no page of anything else', () => {
  const held = new HeldPages('known', PLACES);
  const known = { start: 1200 };
  held.letIn('known', { page: 'known', bytes: 9, holds: 'known ground' }, { known } as unknown as CookedPage);
  held.letIn('looks', { page: 'looks', bytes: 9, holds: 'looks' }, {
    looks: [],
    grids: [],
  } as unknown as CookedPage);
  expect(held.knownGround('known')).toBe(known);
  expect(held.knownGround('looks')).toBeUndefined();
  expect(held.knownGround('nowhere')).toBeUndefined();
});

test('a page of coarse looks finds no place while all that lies in the pool of its sort is in use', () => {
  const held = new HeldPages('looks', PLACES);
  const wantedAs = (page: PageName) => ({ page, bytes: 9, holds: 'looks' as const });
  const pages = Array.from({ length: PLACES.outsides }, (_, at) => `looks ${at}`);
  for (const page of pages) {
    held.letIn(page, wantedAs(page), { looks: [], grids: [] } as unknown as CookedPage);
  }
  expect(held.count.outsides).toBe(PLACES.outsides);
  held.start({ directory: [], pages });
  expect(held.hasPlaceFor('another', wantedAs('another'))).toBe(false);
  held.start({ directory: [], pages: pages.slice(1) });
  expect(held.hasPlaceFor('another', wantedAs('another'))).toBe(true);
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
