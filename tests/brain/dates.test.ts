import { describe, expect, test } from 'vitest';
import { type TileEntry, tilesByKey } from '../../contract/directory.ts';
import type { Cut } from '../../contract/outside.ts';
import { type PageLink, tileOver } from '../../contract/pages.ts';
import { NO_PLATE } from '../../contract/places.ts';
import type { Tile } from '../../contract/tiles.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  spanBetween,
  spanOf,
  toNanoseconds,
} from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { cutAt } from '../../engine/brain/cuts.ts';
import { directoryOf, type Said } from '../../engine/brain/entries.ts';
import { LINE, levelsInTime } from '../../engine/brain/pace.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Grid, Shown, TiledLayer } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { inOne } from '../oracles/time.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, knownIn, NOTHING_HELD, quarterOver, withAll } from './known.ts';
import { chances, lotsOf, roundTick, WINDOW } from './views.ts';

/* Which page serves a date, and which level in time is read at a pace. */

test('the cut that serves a date is the last one that is no later, and none serves it from the end on', () => {
  const lot = chances(71n);
  for (let round = 0; round < 300; round += 1) {
    // Some cuts follow each other by a nanosecond, and others by billions of years.
    let date: ExactDate = { day: lot.whole(-5_040_347_000_000, 0), nanoseconds: 0 };
    const starts = Array.from({ length: lot.whole(1, 40) }, () => {
      date = addSpan(date, spanOf(lot.isSo() ? 1n : BigInt(Math.floor(10 ** lot.between(0, 25)))));
      return date;
    });
    const end = starts.pop() as ExactDate;
    const cuts = starts.map((from): Cut<PageLink> => ({ from, whole: true }));
    for (const near of [...starts, end].flatMap(roundTick)) {
      const slow =
        compareDates(near, end) >= 0 ? -1 : starts.findLastIndex((from) => inOne(from) <= inOne(near));
      expect(cutAt({ cuts, end }, near)).toBe(slow);
    }
  }
});

/** A tile whose keys lie a day apart, and at each further level in time twice as far. Each of them is a page. */
function tileOf(bytes: number, levels = 4): TileEntry[] {
  return Array.from({ length: levels }, (_, halved): TileEntry => {
    const cuts = Array.from({ length: 2 ** (6 - halved) }, (_, at): Cut<PageLink> => {
      return { from: { day: at * 2 ** halved, nanoseconds: 0 }, page: `${halved} ${at}`, bytes };
    });
    return {
      layer: 'land',
      tile: { face: 0, level: 0, x: 0, y: 0 },
      halved,
      cuts,
      end: { day: 64, nanoseconds: 0 },
    };
  });
}

/** The level in time at a pace of so many days a second, at 60 pictures a second. */
function levelAt(tiles: readonly (readonly TileEntry[])[], days: number, nanoseconds = 0): number {
  const date = { day: 33, nanoseconds: 5 };
  return levelsInTime([{ tiles, isCutByDate: false }], date, { days, nanoseconds }, 60)[0] ?? 0;
}

test('the level in time is the finest whose keys last as long as a picture', () => {
  const tile = tileOf(9_000);
  expect(levelAt([tile], 0)).toBe(0);
  // At 60 days a second a picture covers a day, and that is how long a key lasts. So it is backward.
  expect([60, -60].map((pace) => levelAt([tile], pace))).toEqual([0, 0]);
  expect([61, -61, 120, 121, 240].map((pace) => levelAt([tile], pace))).toEqual([1, 1, 1, 2, 2]);
  // Where even the coarsest passes too fast, it is read nevertheless.
  expect(levelAt([tile], 1e9)).toBe(3);
  // What is not there at a level is as the next finer one, so a tile with one level says nothing of a coarser one.
  expect(levelAt([tileOf(9_000, 1)], 1e9)).toBe(0);
});

test('and it is one whose pages the line can bring', () => {
  // At 60 days a second a new page is needed 60 times a second, and the line brings 2.4 MB in that time.
  const most = LINE / 60;
  expect(most).toBe(40_000);
  expect(levelAt([tileOf(most)], 60)).toBe(0);
  expect(levelAt([tileOf(most + 1)], 60)).toBe(1);
  // All the tiles of a picture share the line, and at one pace less is asked of it at a coarser level.
  expect(levelAt([tileOf(most / 2), tileOf(most / 2)], 60)).toBe(0);
  expect(levelAt([tileOf(most / 2), tileOf(most / 2 + 1)], 60)).toBe(1);
  // What counts is the page that comes next. That is another one where the date runs backward.
  const heavier = tileOf(most).map((entry) => ({
    ...entry,
    cuts: entry.cuts.map((cut) => ({ ...cut, bytes: cut.from.day > 33 ? most + 1 : most })),
  }));
  expect([60, -60].map((pace) => levelAt([heavier], pace))).toEqual([1, 0]);
  // A tile that is covered at every date asks for nothing, however large the pages were.
  const covered = tileOf(9e9).map((entry) => ({
    ...entry,
    cuts: [{ from: { day: 0, nanoseconds: 0 }, whole: true as const }],
  }));
  expect(levelAt([tileOf(most), covered], 60)).toBe(0);
});

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const block = blockOf(world);
  const known = knownIn(block);
  const release = world.release.name;

  /** What the directory says of a tile by the contract's own look-up. Where it has no page, the tile over it says it. */
  function saidOf(of: string, seen: TiledLayer, tile: Tile): TileEntry {
    const { map, layer, halved, plate } = seen;
    const entries = known.tiles(of, map, tileOver(tile)) ?? [];
    const entry = tilesByKey(entries)({ layer, tile, halved, ...(plate !== undefined && { plate }) });
    if (entry) return entry;
    const { face, level, x, y } = tile;
    if (entries.length > 0 || level === 0) throw new Error(`Nothing is said of ${JSON.stringify(tile)}.`);
    return saidOf(of, seen, { face, level: level - 1, x: x >> 1, y: y >> 1 });
  }

  test('a plan reads of every tile what the directory says of it, at one level in time for each layer', () => {
    const lots = lotsOf(world, 72n);
    const count = { tiles: 0, blends: 0, behind: 0, coarser: 0 };
    for (let at = 0; at < 700; at += 1) {
      const pace = { days: lots.isSo() ? 0 : Math.floor(10 ** lots.between(3, 12)), nanoseconds: 0 };
      const view: View = { ...lots.viewOfGround(), pace };
      const { globes } = planOf(known, view, WINDOW);
      for (const { of, layer } of globes.flatMap(({ of, layers }) =>
        layers.map((layer) => ({ of, layer })),
      )) {
        if (layer.halved > 0) count.coarser += 1;
        for (const { tile, shown, over, behind } of layer.tiles) {
          expect(over).toBeUndefined();
          count.tiles += 1;
          if (expectRead(shown, saidOf(of, layer, tile), view.date)) count.blends += 1;
          if (layer.counts === 1) expect(behind).toBeUndefined();
          else expectRead(behind, saidOf(of, layer, quarterOver(tile)), view.date);
          if (behind) count.behind += 1;
        }
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(50);
  });

  /** Holds what is drawn against what the directory says. It gives whether that is on its way from one grid to another. */
  function expectRead(shown: Shown | undefined, { cuts }: TileEntry, date: ExactDate): boolean {
    const reached = cuts.findLastIndex(({ from }) => inOne(from) <= inOne(date));
    const [cut, next] = [cuts[reached], cuts[reached + 1]];
    // Before the first of its cuts, a tile shows nothing.
    expect(shown?.now).toEqual(cut ? gridOf(cut) : 'nothing');
    if (!cut?.blends || !next) return false;
    const gone = Number(inOne(date) - inOne(cut.from)) / Number(inOne(next.from) - inOne(cut.from));
    if (!shown?.next) expect(gridOf(next)).toEqual(gridOf(cut));
    else expect(shown.next).toEqual({ grid: gridOf(next), gone: expect.closeTo(gone, 12) });
    return true;
  }

  function gridOf(cut: Cut<PageLink>): Grid {
    if ('page' in cut) return { page: cut.page, grid: 0 };
    return 'whole' in cut ? 'whole' : 'nothing';
  }

  test('with only some pages of the directory held, it says of a tile what it would say with all of them, or that it does not know', () => {
    const lots = lotsOf(world, 73n);
    const fine = blockOf(finelyMapped(world));
    const all = knownIn(fine);
    const body = [...fine.things.values()].flatMap(({ way }) => way).find(({ maps }) => maps.length > 0);
    const map = body?.maps[0];
    if (!body || !map) throw new Error('This world has no map.');
    expect(map.finest).toBeGreaterThan(7);
    const count = { all: 0, unknown: 0 };
    for (let at = 0; at < 400; at += 1) {
      const level = lots.whole(0, map.finest + 1);
      const [x, y] = [lots.whole(0, 2 ** level), lots.whole(0, 2 ** level)];
      const tile: Tile = { face: lots.whole(0, 6), level, x, y };
      // The tile and all that it lies in, each with a page that speaks of it.
      const way = Array.from({ length: level + 1 }, (_, up): Tile => {
        return { ...tile, level: level - up, x: x >> up, y: y >> up };
      });
      const some = way.map(tileOver).filter(() => !lots.isSo(4));
      const directory = some.map((over) => ({
        directory: { release, holds: 'tiles', of: body.id, part: map.name, tile: over } as const,
      }));
      const partly = knownIn(fine, withAll(NOTHING_HELD, directory));
      for (const { name: layer, carriers } of map.layers) {
        for (const { plate } of carriers) {
          const [whole, part] = [all, partly].map((held) => {
            const said = directoryOf(held, body.id, map, world.release.present);
            return said.tilesOf(layer, plate === NO_PLATE ? undefined : plate).ask(tile);
          });
          expect(whole?.missing).toEqual([]);
          const isAll = part?.missing.length === 0;
          if (isAll) expect(shownBy(part)).toEqual(shownBy(whole));
          for (const page of part?.missing ?? []) {
            // Each of them speaks of the tile, or of one that it lies in, and is not here.
            if (page.holds !== 'tiles' || !page.tile) throw new Error('Only such a page speaks of tiles.');
            expect(way.map(tileOver)).toContainEqual(page.tile);
            expect(partly.tiles(body.id, map.name, page.tile)).toBeUndefined();
          }
          count[isAll ? 'all' : 'unknown'] += 1;
        }
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(100);
  });

  test('a picture rests on no page of the directory that says nothing', () => {
    const lots = lotsOf(world, 75n);
    const fine = blockOf(finelyMapped(world));
    const all = knownIn(fine);
    let count = 0;
    for (let at = 0; at < 200; at += 1) {
      const { restsOn } = planOf(all, lots.viewOfGround(), WINDOW);
      for (const address of restsOn.directory) {
        // Where no layer has a grid on the level between, each tile looks like the one over it, and there is no page.
        if (address.holds !== 'tiles') continue;
        expect(fine.tilesIn(address).length, JSON.stringify(address)).toBeGreaterThan(0);
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(1000);
  });

  /** What a tile shows at which dates, whichever tile over it says so where it looks like that. */
  function shownBy(said: Said | undefined) {
    return said?.of?.entries.map(({ halved, cuts, end }) => ({ halved, cuts, end }));
  }

  test('as long as all that goes round can be followed, and nothing begins or ends close by, the pace changes nothing of what is there, of where it is, or of from where it is seen', () => {
    const lots = lotsOf(world, 74n);
    const rounds = world.things.flatMap(({ place, frame: { turn } }) => {
      return [...(place && 'orbit' in place ? [place.orbit] : []), ...(turn ? [turn] : [])];
    });
    const periods = rounds.flatMap((round) => {
      return 'keys' in round ? round.keys.map(({ period }) => period) : [round.period];
    });
    const shortest = Math.min(...periods.map((period) => Number(toNanoseconds(period))));
    // The lamp can come round over a ground as fast as that turns and circles together.
    const followed = (shortest * limits.fastTime.standsStill.fromRounds) / 2;
    const ticks = world.things.flatMap(({ life }) => [life.start.date, ...(life.end ? [life.end.date] : [])]);
    let count = 0;
    for (let at = 0; at < 500; at += 1) {
      const view = { ...lots.view(), pace: STILL };
      const pace = spanOf(BigInt(Math.floor(followed ** lots.share())) * lots.oneOf([1n, -1n]));
      // A mark comes and goes softly over that long, and `ends.test.ts` tests how.
      const reach = Math.abs(Number(toNanoseconds(pace))) * limits.fastTime.comesAndGoes.seconds;
      if (ticks.some((tick) => Math.abs(Number(toNanoseconds(spanBetween(tick, view.date)))) <= reach))
        continue;
      count += 1;
      const [still, fast] = [view, { ...view, pace }].map((side) => planOf(known, side, WINDOW));
      for (const what of [
        'date',
        'width',
        'chosen',
        'eye',
        'centre',
        'crossings',
        'things',
        'orbits',
        'lamps',
        'shadows',
      ] as const) {
        expect(fast?.[what], what).toEqual(still?.[what]);
      }
    }
    expect(count).toBeGreaterThan(300);
  });
});
