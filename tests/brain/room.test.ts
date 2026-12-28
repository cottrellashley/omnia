import { describe, expect, test } from 'vitest';
import { planOf } from '../../engine/brain/plan.ts';
import { piecedTableOf, tableOf, weighedTableOf } from '../../engine/brain/room.ts';
import type { Known } from '../../engine/plan/known.ts';
import { isSettled, type Plan } from '../../engine/plan/plan.ts';
import type { PiecedTable, Stand, Table, WeighedTable } from '../../engine/plan/room.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, knownIn } from './known.ts';
import { chances, lotsOf, WINDOW } from './views.ts';

/** The same table, slow and with nothing clever in it: a row of slots, each with its page and when that was in use last. */
function slowTableOf(count: number): Table {
  const slots: { page: string; used: number }[] = [];
  let now = 0;
  let started = 0;
  const tick = () => {
    now += 1;
    return now;
  };
  const at = (page: string) => slots.findIndex((slot) => slot.page === page);
  const oldest = () => slots.toSorted((a, b) => a.used - b.used)[0];
  const isFull = (page: string) => at(page) < 0 && slots.length >= count;
  return {
    slotOf: (page) => (at(page) < 0 ? undefined : at(page)),
    hasPlaceFor: (page) => !isFull(page) || (oldest()?.used ?? started) < started,
    wouldGoOut(page) {
      const { page: last, used } = oldest() ?? { page: '', used: started };
      return isFull(page) && used < started ? last : undefined;
    },
    start(restsOn) {
      started = tick();
      for (const page of restsOn) {
        const slot = slots[at(page)];
        if (slot) slot.used = tick();
      }
    },
    letIn(page) {
      const oldest = slots.findIndex(({ used }) => used === Math.min(...slots.map((slot) => slot.used)));
      const place = at(page) >= 0 ? at(page) : slots.length < count ? slots.length : oldest;
      const slot = slots[place];
      if (slot && slot.page !== page && slot.used > started) return undefined;
      slots[place] = { page, used: tick() };
      return place;
    },
  };
}

test('the table is never fuller than its room, and the oldest page goes out first', () => {
  const lot = chances(141n);
  const count = { in: 0, out: 0, refused: 0 };
  for (let round = 0; round < 300; round += 1) {
    const room = lot.whole(1, 12);
    const [table, slow, again] = [tableOf(room), slowTableOf(room), tableOf(room)];
    const pages = Array.from({ length: lot.whole(1, 20) }, (_, at) => `page ${at}`);
    const held = () => pages.filter((page) => table.slotOf(page) !== undefined);
    let restsOn: string[] = [];
    for (let step = 0; step < 60; step += 1) {
      if (lot.isSo(5)) {
        // A picture rests on pages that are held, and may name one that is not.
        restsOn = held().filter(() => lot.isSo());
        for (const one of [table, slow, again]) one.start(lot.isSo(4) ? [...restsOn, 'no page'] : restsOn);
      }
      const page = lot.oneOf(pages);
      for (const one of pages) {
        expect(table.hasPlaceFor(one)).toBe(slow.hasPlaceFor(one));
        expect(table.wouldGoOut(one)).toBe(slow.wouldGoOut(one));
      }
      const [before, had] = [held(), table.slotOf(page)];
      const [hasPlace, goesOut] = [table.hasPlaceFor(page), table.wouldGoOut(page)];
      const slot = table.letIn(page);
      // What was said of it before is what has happened.
      expect(slot !== undefined).toBe(hasPlace);
      expect(before.filter((one) => table.slotOf(one) === undefined)).toEqual(
        goesOut === undefined ? [] : [goesOut],
      );
      expect(slot).toBe(slow.letIn(page));
      // The same questions get the same answers.
      expect(slot).toBe(again.letIn(page));
      const after = held();
      for (const one of pages) expect(table.slotOf(one)).toBe(slow.slotOf(one));
      const slots = after.map((one) => table.slotOf(one) ?? -1);
      expect(new Set(slots).size).toBe(after.length);
      expect(slots.every((at) => at >= 0 && at < room)).toBe(true);
      // Nothing that the picture rests on has gone.
      expect(after).toEqual(expect.arrayContaining(restsOn));
      if (slot === undefined) count.refused += 1;
      else if (had === undefined) count[before.every((one) => after.includes(one)) ? 'in' : 'out'] += 1;
    }
  }
  expect(Math.min(...Object.values(count))).toBeGreaterThan(500);
});

/** The table that goes by bytes, slow and with nothing clever in it: a list of pages, each with when it was in use last. */
function slowWeighedTableOf(most: number, heaviest: number): WeighedTable {
  let pages: { readonly page: string; readonly bytes: number; readonly used: number }[] = [];
  let [now, started] = [0, 0];
  const sum = (some: typeof pages) => some.reduce((all, { bytes }) => all + bytes, 0);
  const has = (page: string) => pages.some((one) => one.page === page);
  const use = (page: string) => {
    now += 1;
    pages = pages.map((one) => (one.page === page ? { ...one, used: now } : one));
  };
  const inUse = () => pages.filter(({ used }) => used > started);
  return {
    get bytes() {
      return sum(pages);
    },
    has,
    use,
    start(restsOn) {
      started = now;
      for (const page of restsOn) use(page);
    },
    hasPlaceFor: (page) => has(page) || sum(inUse()) + heaviest <= most,
    letIn(page, bytes) {
      const out: string[] = [];
      if (!has(page)) {
        if (sum(inUse()) + bytes > most) return undefined;
        const byAge = pages.toSorted((a, b) => a.used - b.used);
        while (sum(byAge) + bytes > most) out.push(byAge.shift()?.page ?? '');
        pages = [...byAge, { page, bytes, used: 0 }];
      }
      use(page);
      return out;
    },
    drop(page) {
      pages = pages.filter((one) => one.page !== page);
    },
  };
}

test('the table of pieces gives each page a place of its own, and never drives out one that is in use', () => {
  const lot = chances(145n);
  const count = { in: 0, 'one out': 0, 'many out': 0, refused: 0 };
  for (let round = 0; round < 200; round += 1) {
    const [inBlock, blocks, slots] = [8, lot.whole(1, 6), lot.whole(1, 20)];
    const [table, again] = [0, 1].map(() => piecedTableOf({ slots, blocks, inBlock })) as [
      PiecedTable,
      PiecedTable,
    ];
    const pages = Array.from({ length: 24 }, (_, at) => {
      return { page: `page ${at}`, pieces: lot.isSo(3) ? lot.whole(1, 9) : lot.whole(1, 3) };
    });
    const held = () => pages.map(({ page }) => page).filter((page) => table.standOf(page));
    /** When each page was in use last, and when the picture started. */
    const used = new Map<string, number>();
    let [now, started] = [0, 0];
    const use = (page: string) => {
      now += 1;
      used.set(page, now);
    };
    const isInUse = (page: string) => (used.get(page) ?? -1) > started;
    for (let step = 0; step < 60; step += 1) {
      if (lot.isSo(5)) {
        const restsOn = held().filter(() => lot.isSo());
        for (const one of [table, again]) one.start([...restsOn, 'no page']);
        started = now;
        for (const page of restsOn) use(page);
      }
      const { page, pieces } = lot.oneOf(pages);
      const before = new Map(held().map((one) => [one, table.standOf(one)]));
      const hadPlace = table.hasPlaceFor(page);
      const out = table.letIn(page, pieces);
      expect(again.letIn(page, pieces)).toEqual(out);
      if (!out) {
        // It was no surprise, nothing has gone, and what stands in the way is in use.
        expect(hadPlace).toBe(false);
        expect(new Map(held().map((one) => [one, table.standOf(one)]))).toEqual(before);
        expect([...before.keys()].some(isInUse)).toBe(true);
        count.refused += 1;
        continue;
      }
      expect(out.filter(isInUse)).toEqual([]);
      expect(held().toSorted()).toEqual(
        [...new Set([...before.keys(), page])].filter((one) => !out.includes(one)).toSorted(),
      );
      if (!before.has(page)) count[out.length === 0 ? 'in' : out.length === 1 ? 'one out' : 'many out'] += 1;
      use(page);
      // Whoever was there stands where it stood.
      for (const [one, stand] of before) {
        if (!out.includes(one))
          expect(table.standOf(one)).toMatchObject({ ...stand, used: expect.anything() });
      }
      const stands = held().map((one) => table.standOf(one) as Stand);
      const [slotsHeld, places] = [new Set<number>(), new Set<number>()];
      for (const stand of stands) {
        expect(stand.slot).toBeLessThan(slots);
        slotsHeld.add(stand.slot);
        const last = stand.first + stand.pieces - 1;
        // It never lies over the edge of a block.
        expect(Math.floor(stand.first / inBlock)).toBe(Math.floor(last / inBlock));
        expect(last).toBeLessThan(blocks * inBlock);
        for (let piece = stand.first; piece <= last; piece += 1) places.add(piece);
      }
      expect(slotsHeld.size).toBe(stands.length);
      expect(places.size).toBe(stands.reduce((sum, one) => sum + one.pieces, 0));
    }
  }
  expect(Math.min(...Object.values(count))).toBeGreaterThan(100);
});

test('as many of the heaviest pages as there are blocks find a place, wherever light ones stood before', () => {
  const lot = chances(146n);
  for (let round = 0; round < 50; round += 1) {
    const blocks = lot.whole(2, 12);
    const table = piecedTableOf({ slots: 2 * blocks, blocks, inBlock: 8 });
    for (let page = 0; page < 60; page += 1) table.letIn(`old ${page}`, lot.whole(1, 9));
    const kept = Array.from({ length: 60 }, (_, page) => `old ${page}`)
      .filter((page) => table.standOf(page))
      .slice(0, lot.whole(0, blocks));
    table.start(kept);
    for (let page = kept.length; page < blocks; page += 1) {
      expect(table.hasPlaceFor(`new ${page}`)).toBe(true);
      expect(table.letIn(`new ${page}`, 8)).toBeDefined();
    }
    for (const page of kept) expect(table.standOf(page)).toBeDefined();
  }
});

test('the table that goes by bytes never takes more than it may, and the oldest pages go out first', () => {
  const lot = chances(143n);
  const count = { in: 0, 'one out': 0, 'many out': 0, refused: 0 };
  for (let round = 0; round < 300; round += 1) {
    const heaviest = 100;
    const most = lot.whole(heaviest, 6 * heaviest);
    const [table, slow] = [weighedTableOf(most, heaviest), slowWeighedTableOf(most, heaviest)];
    const pages = Array.from({ length: 20 }, (_, at) => {
      return { page: `page ${at}`, bytes: lot.whole(1, lot.isSo(3) ? heaviest : 10) };
    });
    let restsOn: string[] = [];
    for (let step = 0; step < 60; step += 1) {
      if (lot.isSo(5)) {
        restsOn = pages.flatMap(({ page }) => (table.has(page) && lot.isSo() ? [page] : []));
        for (const one of [table, slow]) one.start(lot.isSo(4) ? [...restsOn, 'no page'] : restsOn);
      }
      if (lot.isSo(3)) {
        const { page } = lot.oneOf(pages);
        for (const one of [table, slow]) one.use(page);
      }
      if (lot.isSo(8)) {
        const { page } = lot.oneOf(pages);
        for (const one of [table, slow]) one.drop(page);
        restsOn = restsOn.filter((other) => other !== page);
      }
      const { page, bytes } = lot.oneOf(pages);
      const [had, hasPlace] = [table.has(page), table.hasPlaceFor(page)];
      expect(hasPlace).toBe(slow.hasPlaceFor(page));
      const out = table.letIn(page, bytes);
      expect(out).toEqual(slow.letIn(page, bytes));
      // A page that was told that there is a place is let in, however heavy it turns out to be.
      if (hasPlace) expect(out).toBeDefined();
      for (const { page } of pages) expect(table.has(page)).toBe(slow.has(page));
      expect(table.bytes).toBe(slow.bytes);
      expect(table.bytes).toBeLessThanOrEqual(most);
      // Nothing that the picture rests on has gone.
      expect(restsOn.every((page) => table.has(page))).toBe(true);
      if (!out) count.refused += 1;
      else if (!had) count[out.length === 0 ? 'in' : out.length === 1 ? 'one out' : 'many out'] += 1;
    }
  }
  expect(Math.min(...Object.values(count))).toBeGreaterThan(300);
});

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = finelyMapped(tinyWorld(name));
  const whole = knownIn(blockOf(world));

  test('while a view stands still, its picture only ever gets finer, however small the room is', () => {
    const lots = lotsOf(world, 142n);
    const count = { settled: 0, 'without room': 0, coarser: 0 };
    for (let round = 0; round < 60; round += 1) {
      const table = tableOf(lots.whole(10, 150));
      const known: Known = { ...whole, isHeld: (page) => table.slotOf(page) !== undefined };
      const first = lots.viewOfGround();
      // The second view finds the room full of what the first one asked for, and the third finds what is left of that.
      const second = { ...first, width: first.width * 2 ** lots.between(-4, 4) };
      for (const view of [first, second, first]) {
        const words = JSON.stringify(view);
        let last = planOf(known, view, WINDOW);
        for (let picture = 0; picture < 40 && !isSettled(last); picture += 1) {
          table.start(last.restsOn.pages);
          // Some tiles come before the next picture, in any order, and with them one that nobody asks for any more.
          for (const need of last.needs) if ('tile' in need && lots.isSo(4)) table.letIn(need.tile);
          table.letIn(`an old page ${lots.whole(0, 50)}`);
          const plan = planOf(known, view, WINDOW);
          expectNoCoarser(last, plan, words);
          count.coarser += levelsOf(plan).filter(({ of, level }) => level >= 0 && level < of).length;
          last = plan;
        }
        count[isSettled(last) ? 'settled' : 'without room'] += 1;
      }
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(10);
  });
});

/** Of each tile of a picture: its own level, and that of what is drawn there. That is -1 where nothing is. */
function levelsOf({ globes }: Plan): { readonly of: number; readonly level: number }[] {
  return globes.flatMap(({ layers }) => {
    return layers.flatMap(({ level, tiles }) => {
      return tiles.map(({ shown, over }) => ({ of: level, level: shown ? (over?.level ?? level) : -1 }));
    });
  });
}

function expectNoCoarser(before: Plan, after: Plan, words: string): void {
  const [last, next] = [levelsOf(before), levelsOf(after)];
  expect(next.length, words).toBe(last.length);
  for (const [at, { level }] of last.entries()) expect(next[at]?.level, words).toBeGreaterThanOrEqual(level);
}
