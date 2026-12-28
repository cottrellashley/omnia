import { describe, expect, test } from 'vitest';
import type { PageName } from '../../contract/pages.ts';
import { pixelAt, type Tile } from '../../contract/tiles.ts';
import type { View } from '../../contract/view.ts';
import { pagesOf } from '../../engine/brain/cuts.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan, Shown, TiledLayer } from '../../engine/plan/plan.ts';
import { groundUnder } from '../oracles/ground.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, heldBy, knownIn, quarterOver } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * From one level of a map to the next. By decision note D-0080 a level is mixed with the one over it, by the width alone.
 * So a picture does not change at once where a finer level comes in.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const block = blockOf(finelyMapped(world));
  const known = knownIn(block);

  /**
   * A view of mapped ground, and the width at which its map goes over from some level to the next finer one. Nothing is left
   * over of a click, so the view is as wide at that ground as it says.
   */
  function overLevel(lots: Lots, level: number): { readonly view: View; readonly changesAt: number } {
    const { away: _, ...view } = lots.viewOfGround();
    const { body = '', radius = 1 } = groundUnder(world, view.chosen, view.date) ?? {};
    if (!known.outside(body)?.maps.length) return overLevel(lots, level);
    return { view, changesAt: pixelAt(radius, level) * WINDOW.quality.down };
  }

  test('as a finer level comes in it counts for nothing, and all is drawn as it was right before', () => {
    const lots = lotsOf(world, 141n);
    const count = { layer: 0, tile: 0 };
    for (let at = 0; at < 200; at += 1) {
      const level = lots.whole(0, 7);
      const { view, changesAt } = overLevel(lots, level);
      const [before, after] = [1 + 1e-12, 1 - 1e-12].map((times) => {
        return planOf(known, { ...view, width: changesAt * times }, WINDOW);
      }) as [Plan, Plan];
      const words = JSON.stringify({ ...view, width: changesAt });
      for (const last of layersOf(before)) {
        expect(last, words).toMatchObject({ level, counts: expect.closeTo(1, 9) });
        const next = layersOf(after).find((layer) => isSame(layer, last));
        if (!next) throw new Error(`"${last.layer}" goes where a finer level comes in, at ${words}.`);
        expect(next, words).toMatchObject({ level: level + 1, counts: expect.closeTo(0, 9) });
        count.layer += 1;
        const shownBefore = new Map(last.tiles.map(({ tile, shown }) => [inShort(tile), shown]));
        for (const { tile, behind } of next.tiles) {
          // A tile that shows nothing is left out.
          expect(behind, words).toEqual(shownBefore.get(inShort(quarterOver(tile))) ?? { now: 'nothing' });
          count.tile += 1;
        }
        const drawnAfter = new Set(next.tiles.map(({ tile }) => inShort(quarterOver(tile))));
        for (const [tile, shown] of shownBefore) {
          if (shown?.now !== 'nothing' || shown.next) expect(drawnAfter, words).toContain(tile);
        }
      }
    }
    expect(count.layer).toBeGreaterThan(200);
    expect(count.tile).toBeGreaterThan(5000);
  });

  test('a level counts by how much of a doubling is gone, and in full from the size of a pixel on', () => {
    const lots = lotsOf(world, 142n);
    for (let at = 0; at < 200; at += 1) {
      const level = lots.whole(0, 7);
      const { view, changesAt } = overLevel(lots, level);
      const gone = lots.between(0.001, 0.999);
      for (const { counts, stretched, tiles } of layersOf(
        planOf(known, { ...view, width: changesAt / 2 ** gone }, WINDOW),
      )) {
        expect(counts).toBeCloseTo(gone, 9);
        expect(stretched).toBeCloseTo(2 ** (gone - 1), 9);
        expect(tiles.every(({ behind }) => behind)).toBe(true);
      }
      // A map ends at its finest level. From there on that is stretched, and nothing is mixed with it.
      const { finest = 0 } = known.outside(view.chosen)?.maps[0] ?? {};
      const wide = overLevel(lots, finest);
      const closest = { ...wide.view, width: (wide.changesAt / 2 ** finest) * lots.between(1e-3, 1) };
      for (const { counts, stretched, tiles } of layersOf(planOf(known, closest, WINDOW))) {
        if (stretched < 1) continue;
        expect(counts).toBe(1);
        expect(tiles.some(({ behind }) => behind)).toBe(false);
      }
    }
  });

  test('a picture asks for the tiles over its own, and while they are missing what else is held counts for the rest', () => {
    const lots = lotsOf(world, 143n);
    const count = { 'without those over them': 0, 'without its own': 0 };
    for (let at = 0; at < 100; at += 1) {
      const { view, changesAt } = overLevel(lots, lots.whole(0, 7));
      const now = { ...view, width: changesAt / 2 ** lots.between(0.01, 0.99) };
      const whole = planOf(known, now, WINDOW);
      const { pages, directory } = heldBy(whole);
      const tiles = layersOf(whole).flatMap((layer) => layer.tiles);
      const [own, over] = [
        pagesIn(tiles.map(({ shown }) => shown)),
        pagesIn(tiles.map(({ behind }) => behind)),
      ];
      const without = (some: ReadonlySet<PageName>) => {
        const left = new Set([...pages].filter((page) => !some.has(page)));
        return planOf(knownIn(block, { pages: left, directory }), now, WINDOW);
      };
      const words = JSON.stringify(now);
      const sharp = without(over);
      expect(missingIn(sharp), words).toEqual(over);
      const blurred = without(own);
      expect(missingIn(blurred), words).toEqual(own);
      for (const [at, { tile, shown, behind }] of tiles.entries()) {
        const [one, other] = [sharp, blurred].map((plan) => {
          return layersOf(plan).flatMap((layer) => layer.tiles)[at];
        });
        const [isOver, isOwn] = [behind, shown].map((shown) => pagesIn([shown]).size > 0);
        const { meanwhile, ...rest } = one ?? {};
        expect(rest, words).toEqual({ tile, shown, ...(!isOver && { behind }) });
        // Else a level that has only just come in, and counts for nearly nothing, would show in full at once.
        const { counts, level } = layersOf(whole).find(({ tiles }) =>
          tiles.some((seen) => seen.tile === tile),
        ) as TiledLayer;
        if (isOver) expect(meanwhile?.[0], words).toEqual({ shown, of: tile, counts });
        else expect(meanwhile, words).toBeUndefined();
        for (const { of } of meanwhile?.slice(1) ?? []) expect(of.level, words).toBeLessThan(level - 1);
        const stands = { tile, shown: behind, over: quarterOver(tile) };
        expect(other, words).toEqual(isOwn ? stands : { tile, shown, behind });
        if (isOver) count['without those over them'] += 1;
        if (isOwn) count['without its own'] += 1;
      }
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(500);
  });
});

function layersOf({ globes }: Plan): readonly TiledLayer[] {
  return globes.flatMap(({ layers }) => layers);
}

function pagesIn(shown: readonly (Shown | undefined)[]): Set<PageName> {
  return new Set(shown.flatMap((one) => (one ? [...pagesOf(one)] : [])));
}

function missingIn({ needs }: Plan): Set<PageName> {
  return new Set(needs.flatMap((need) => ('tile' in need ? [need.tile] : [])));
}

function isSame(one: TiledLayer, other: TiledLayer): boolean {
  return one.map === other.map && one.layer === other.layer && one.plate === other.plate;
}

function inShort({ face, level, x, y }: Tile): string {
  return `${face} ${level} ${x} ${y}`;
}
