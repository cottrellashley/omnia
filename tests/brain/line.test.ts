import { describe, expect, test } from 'vitest';
import type { TileEntry } from '../../contract/directory.ts';
import type { Cut } from '../../contract/outside.ts';
import type { PageLink } from '../../contract/pages.ts';
import { levelFor } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { Pace } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { directoryOf } from '../../engine/brain/entries.ts';
import { layersShown } from '../../engine/brain/layers.ts';
import { LINE, levelsInTime as levelsOf } from '../../engine/brain/pace.ts';
import { outlookOf, planOf } from '../../engine/brain/plan.ts';
import { halvesOf } from '../../engine/brain/shares.ts';
import { tilesIn } from '../../engine/brain/tiles.ts';
import { inOne } from '../oracles/time.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, knownIn } from './known.ts';
import { chances, lotsOf, WINDOW } from './views.ts';

/*
 * How the layers of a picture share the line while the date runs. The line is there for all of them together, so none is
 * read coarser in time than the whole line allows.
 */

type Tiles = readonly (readonly TileEntry[])[];

const PICTURES = 60;
const A_DAY = 86_400_000_000_000;

/** The level in time of each layer, from pages that tell all the dates of their tiles. */
function levelsInTime(layers: readonly Tiles[], date: ExactDate, pace: Pace, pictures: number) {
  return levelsOf(
    layers.map((tiles) => ({ tiles, isCutByDate: false })),
    date,
    pace,
    pictures,
  );
}

/** The coarsest level in time that any of the tiles has. */
function coarsestOf(tiles: Tiles): number {
  return Math.max(0, ...tiles.map((entries) => entries.at(-1)?.halved ?? 0));
}

/**
 * How many bytes a second the tiles of a layer ask for at a level in time. Where a key lasts less than one picture, the
 * layer cannot be read at that level. At its coarsest it is read all the same.
 */
function asked(tiles: Tiles, halved: number, date: ExactDate, daysASecond: number): number {
  let bytes = 0;
  for (const entries of tiles) {
    const { cuts = [], end = date } = entries.findLast((entry) => entry.halved <= halved) ?? {};
    const at = cuts.findLastIndex(({ from }) => inOne(from) <= inOne(date));
    const cut = cuts[at];
    if (!cut || inOne(date) >= inOne(end)) continue;
    const until = cuts[at + 1]?.from ?? end;
    const seconds = Number(inOne(until) - inOne(cut.from)) / A_DAY / Math.abs(daysASecond);
    if (halved < coarsestOf(tiles) && seconds * PICTURES < 1) return Number.POSITIVE_INFINITY;
    const next = cuts[daysASecond > 0 ? at + 1 : at - 1];
    if (next && 'page' in next) bytes += next.bytes / seconds;
  }
  return bytes;
}

/** Holds the levels in time of some layers against the whole line. It gives how many are not at their finest. */
function expectShared(
  layers: readonly { readonly tiles: Tiles; readonly halved: number }[],
  date: ExactDate,
  daysASecond: number,
  words: string,
): number {
  const asks = (tiles: Tiles, halved: number) => asked(tiles, halved, date, daysASecond);
  const now = layers.map(({ tiles, halved }) => asks(tiles, halved));
  const all = now.reduce((sum, bytes) => sum + bytes, 0);
  let coarser = 0;
  for (const [at, { tiles, halved }] of layers.entries()) {
    if (halved === 0) continue;
    coarser += 1;
    const others = all - (now[at] ?? 0);
    for (let finer = 0; finer < halved; finer += 1) {
      expect(others + asks(tiles, finer), `${words}, layer ${at} at ${finer}`).toBeGreaterThan(LINE);
    }
  }
  // Where the line cannot bring all of it, whatever is too much is read as coarse as it goes.
  if (all > LINE) {
    const rest = layers.filter(({ tiles, halved }) => halved < coarsestOf(tiles));
    const theirs = rest.reduce((sum, { tiles, halved }) => sum + asks(tiles, halved), 0);
    expect(theirs, words).toBeLessThanOrEqual(LINE);
  }
  return coarser;
}

/** A layer of some tiles by lot, whose keys last longer and longer at each coarser level in time. */
function layerBy({ whole, between }: ReturnType<typeof chances>): Tiles {
  const levels = whole(1, 7);
  const apart = 10 ** between(-1, 4);
  const bytes = whole(200, 30_000);
  return Array.from({ length: whole(1, 60) }, (_, x) => {
    return tileWith(x, levels, Math.round(apart * 1000), 2 ** levels, bytes);
  });
}

/** A tile whose keys lie so many days apart, and at each further level in time twice as far. Each of them is a page. */
function tileWith(x: number, levels: number, apart: number, keys: number, bytes: number): TileEntry[] {
  return Array.from({ length: levels }, (_, halved): TileEntry => {
    const cuts = Array.from({ length: Math.ceil(keys / 2 ** halved) }, (_, at): Cut<PageLink> => {
      return { from: { day: at * 2 ** halved * apart, nanoseconds: 0 }, page: `${halved} ${at}`, bytes };
    });
    const tile = { face: 0, level: 6, x, y: 0 };
    return { layer: 'any', tile, halved, cuts, end: { day: 1e9, nanoseconds: 0 } };
  });
}

test('no layer is read coarser in time than the whole line allows, and together they do not pass it', () => {
  const lot = chances(161n);
  let coarser = 0;
  for (let round = 0; round < 400; round += 1) {
    const layers = Array.from({ length: lot.whole(1, 9) }, () => layerBy(lot));
    const date = { day: lot.whole(0, 200_000), nanoseconds: lot.whole(0, A_DAY) };
    const days = Math.trunc(10 ** lot.between(3, 8)) * lot.oneOf([1, -1]);
    const levels = levelsInTime(layers, date, { days, nanoseconds: 0 }, PICTURES);
    const read = layers.map((tiles, at) => ({ tiles, halved: levels[at] ?? 0 }));
    coarser += expectShared(read, date, days, `round ${round}`);
    // One that shows no tile in the picture takes nothing from the others.
    expect(levelsInTime([[], ...layers, []], date, { days, nanoseconds: 0 }, PICTURES)).toEqual([
      0,
      ...levels,
      0,
    ]);
  }
  expect(coarser).toBeGreaterThan(300);
});

test('where an even share for each layer fits the line, none is read coarser than with that', () => {
  const lot = chances(163n);
  const count = { alike: 0, finer: 0 };
  for (let round = 0; round < 400; round += 1) {
    const layers = Array.from({ length: lot.whole(2, 9) }, () => layerBy(lot));
    const date = { day: lot.whole(0, 200_000), nanoseconds: lot.whole(0, A_DAY) };
    const days = Math.trunc(10 ** lot.between(3, 8)) * lot.oneOf([1, -1]);
    const levels = levelsInTime(layers, date, { days, nanoseconds: 0 }, PICTURES);
    const even = layers.map((tiles) => {
      const coarsest = coarsestOf(tiles);
      for (let halved = 0; halved < coarsest; halved += 1) {
        if (asked(tiles, halved, date, days) <= LINE / layers.length) return halved;
      }
      return coarsest;
    });
    const all = layers.reduce((sum, tiles, at) => sum + asked(tiles, even[at] ?? 0, date, days), 0);
    if (all > LINE) continue;
    for (const [at, halved] of levels.entries()) {
      expect(halved, `round ${round}, layer ${at}`).toBeLessThanOrEqual(even[at] ?? 0);
      count[halved === even[at] ? 'alike' : 'finer'] += 1;
    }
  }
  expect(count.alike).toBeGreaterThan(200);
  expect(count.finer).toBeGreaterThan(50);
});

test('a layer that the line cannot bring at any level takes nothing from the others', () => {
  const lot = chances(164n);
  const [date, pace] = [
    { day: 5000, nanoseconds: 0 },
    { days: 100_000, nanoseconds: 0 },
  ];
  // Its keys lie a day apart, and at its coarsest two. So a page is needed 50,000 times a second.
  const hopeless = [tileWith(0, 2, 1, 10_000, 20_000)];
  for (let round = 0; round < 100; round += 1) {
    const layers = Array.from({ length: lot.whole(1, 5) }, () => layerBy(lot));
    const without = levelsInTime(layers, date, pace, PICTURES);
    expect(levelsInTime([hopeless, ...layers], date, pace, PICTURES)).toEqual([1, ...without]);
  }
});

test('where the pages tell only one piece of the dates, each layer is read as if they told all of them', () => {
  const lot = chances(165n);
  let halved = 0;
  for (let round = 0; round < 400; round += 1) {
    const [levels, apart] = [lot.whole(1, 7), Math.round(1000 * 10 ** lot.between(-1, 2))];
    const layers = Array.from({ length: lot.whole(1, 5) }, () => {
      const bytes = lot.whole(200, 30_000);
      return Array.from({ length: lot.whole(1, 40) }, (_, x) => {
        return tileWith(x, levels, apart, 2 ** levels, bytes);
      });
    });
    // Whichever way the date runs, there is one more page to come at every level in time.
    const [way, half] = [lot.oneOf([1, -1]), 2 ** (levels - 1) * apart];
    const date = { day: lot.whole(0, half) + (way > 0 ? 0 : half), nanoseconds: 0 };
    const pace = { days: way * Math.trunc(10 ** lot.between(3, 8)), nanoseconds: 0 };
    const [from, to] = [date.day - lot.whole(0, 4 * apart), date.day + lot.whole(1, 4 * apart)];
    const pieces = layers.map((tiles) => ({
      tiles: tiles.map((entries) => entries.map((entry) => inPiece(entry, from, to))),
      isCutByDate: true,
    }));
    const levelsOfAll = levelsInTime(layers, date, pace, PICTURES);
    expect(levelsOf(pieces, date, pace, PICTURES), `round ${round}`).toEqual(levelsOfAll);
    halved += levelsOfAll.filter((level) => level > 0).length;
  }
  expect(halved).toBeGreaterThan(200);
});

/** What a page tells of a tile for one piece of the dates: every cut that serves on a day of it. */
function inPiece({ cuts, end, ...rest }: TileEntry, from: number, to: number): TileEntry {
  const endOf = (at: number) => cuts[at + 1]?.from ?? end;
  const told = cuts.filter((cut, at) => cut.from.day < to && endOf(at).day > from);
  return { ...rest, cuts: told, end: endOf(cuts.indexOf(told.at(-1) as Cut<PageLink>)) };
}

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  test('no layer of a picture is read coarser in time than the whole line allows', () => {
    const world = finelyMapped(tinyWorld(name));
    const known = knownIn(blockOf(world));
    const lots = lotsOf(world, 162n);
    const { layers = [] } = world.release;
    const count = { pictures: 0, coarser: 0 };
    for (let at = 0; at < 700; at += 1) {
      const days = Math.trunc(10 ** lots.between(5, 10.5)) * lots.oneOf([1, -1]);
      const view: View = { ...lots.viewOfGround(), layers: [...layers], pace: { days, nanoseconds: 0 } };
      const { globes } = planOf(known, view, WINDOW);
      const all = tilesOf(view);
      const read = all.flatMap(({ of, map, layer, plate, tiles }) => {
        const drawn = globes
          .find((globe) => globe.of === of)
          ?.layers.find((one) => {
            return one.map === map && one.layer === layer && one.plate === plate;
          });
        return drawn ? [{ tiles, halved: drawn.halved }] : [];
      });
      // A layer that shows nothing yet is not in the plan, and still has a page to come. How it is read, nobody can see.
      const unseen = all.length - read.length;
      if (unseen > 0 && all.some(({ tiles }) => !read.some((one) => one.tiles === tiles) && mayAsk(tiles)))
        continue;
      count.pictures += 1;
      count.coarser += expectShared(read, view.date, days, JSON.stringify(view));
    }
    expect(count.pictures).toBeGreaterThan(300);
    expect(count.coarser).toBeGreaterThan(200);

    /** Each layer that a view shows, with what the directory says of all its tiles in the picture. */
    function tilesOf(view: View) {
      const pixel = 1 / Math.min(WINDOW.quality.across, WINDOW.quality.down);
      return outlookOf(known, view, WINDOW).balls.flatMap((ball) => {
        const { outside, at, radius } = ball;
        return layersShown(ball, view).map(({ map, layer, plate, axes }) => {
          const says = directoryOf(known, outside.id, map, view.date).tilesOf(layer.name, plate);
          const level = Math.min(levelFor(radius, pixel), map.finest);
          const tiles = tilesIn({ axes, at, radius, halves: halvesOf(WINDOW) }, level).flatMap((tile) => {
            const entries = says.look(tile).of?.entries;
            return entries ? [entries] : [];
          });
          return { of: outside.id, map: map.name, layer: layer.name, plate, tiles };
        });
      });
    }
  });
});

/** Whether any page of these tiles could still come. */
function mayAsk(tiles: Tiles): boolean {
  return tiles.some((entries) => entries.some(({ cuts }) => cuts.some((cut) => 'page' in cut)));
}
