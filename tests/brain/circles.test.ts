import { describe, expect, test } from 'vitest';
import type { Circle } from '../../contract/outside.ts';
import type { PageAddress } from '../../contract/pages.ts';
import type { Pair } from '../../contract/places.ts';
import { directionIn, levelFor, TILE_PIXELS, type Tile } from '../../contract/tiles.ts';
import type { View } from '../../contract/view.ts';
import { type Going, nextPages, viewAfter } from '../../engine/brain/ahead.ts';
import { nearTo, showsAnyOf } from '../../engine/brain/circles.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { tilesIn } from '../../engine/brain/tiles.ts';
import { inFull } from '../../engine/brain/widths.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { AxesSeen, Need, Spot } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { placeFrom, randomPlace, spotUnder } from '../cook/shapes.ts';
import { randomWholes } from '../random.ts';
import { dot, platedWorld, wayTo } from './plated.ts';
import { chances, lotsOf, WINDOW } from './views.ts';

/*
 * The brain leaves out what lies outside the circle of a layer, or of what a plate carries in it. It may never leave out a
 * tile that could show some of it, and a picture may not change by it.
 */

const DEGREES = 180 / Math.PI;

/** What a grid can tell of beside its tile, as a share of the tile: 16 pixels from the last of its pixels, on every side. */
const BESIDE = (16 + 4) / TILE_PIXELS;

/** How far the nearest place of a tile, or of what its grid tells of beside it, lies from another place, in degrees. */
function farFrom(place: Pair, tile: Tile): number {
  const steps = Array.from({ length: 21 }, (_, step) => -BESIDE + (step / 20) * (1 + 2 * BESIDE));
  const ways = steps.flatMap((across) => steps.map((up) => directionIn(tile, across, up)));
  return Math.acos(Math.min(1, Math.max(...ways.map((way) => dot(way, wayTo(place)))))) * DEGREES;
}

describe('a tile near a circle', () => {
  const [lot, random] = [chances(91n), randomWholes(94n)];
  const cases = Array.from({ length: 2000 }, () => {
    const circle: Circle = { middle: randomPlace(random), degrees: lot.isSo(4) ? 0 : 90 * lot.share() ** 2 };
    const level = lot.whole(0, 14);
    // Most tiles near its edge, where it is settled.
    const off = (lot.between(-1.5, 2) * 90) / 2 ** level;
    const place = placeFrom(
      circle.middle,
      Math.min(180, Math.abs(circle.degrees + off)),
      lot.between(0, 360),
    );
    const { tile } = spotUnder(wayTo(place), level);
    return { circle, tile, isNear: nearTo(circle)(tile), far: farFrom(circle.middle, tile) - circle.degrees };
  });

  test('is never left out if its grid can tell of any place in the circle', () => {
    const telling = cases.filter(({ far }) => far <= 0);
    expect(telling.length).toBeGreaterThan(300);
    expect(telling.filter(({ isNear }) => !isNear)).toEqual([]);
  });

  test('is left out if the circle lies more than a tile away from it', () => {
    const away = cases.filter(({ tile, far }) => far > 90 / 2 ** tile.level);
    expect(away.length).toBeGreaterThan(300);
    expect(away.filter(({ isNear }) => isNear)).toEqual([]);
  });

  test('lies in tiles that are near it as well, so that a search from the coarsest down finds it', () => {
    for (const { circle, tile, isNear } of cases) {
      const over = { ...tile, level: tile.level - 1, x: tile.x >> 1, y: tile.y >> 1 };
      if (isNear && tile.level > 0) expect(nearTo(circle)(over), JSON.stringify({ circle, tile })).toBe(true);
    }
  });

  test('is every tile where nobody says that there is a circle', () => {
    expect(cases.every(({ tile }) => nearTo(undefined)(tile))).toBe(true);
  });
});

test('nothing is left out of a picture that shows a tile near its circle, and most of what lies elsewhere is', () => {
  const [lot, random] = [chances(92n), randomWholes(95n)];
  const halves = [WINDOW.across / WINDOW.down / 2, 0.5] as const;
  const count = { shown: 0, leftOut: 0, keptInVain: 0 };
  for (let at = 0; at < 1500; at += 1) {
    const radius = 10 ** lot.between(-1, 3);
    const middle = randomPlace(random);
    const [x, y, z] = wayTo(middle);
    const eye = Math.hypot(x, y);
    // The eye stands above a place, with the north up, and that place lies anywhere near the picture.
    const columns = [
      [-y / eye, x / eye, 0],
      [(-z * x) / eye, (-z * y) / eye, eye],
      [x, y, z],
    ] as const;
    const axes = [0, 1, 2].map((axis) => columns.map((way) => way[axis as 0 | 1 | 2])) as unknown as AxesSeen;
    // The picture is flat, or the eye stands over the front of the globe, as close as in space or further off.
    const spot: Spot = [lot.between(-1, 1), lot.between(-1, 1), -radius];
    const perspective = lot.isSo() ? 0 : inFull() * lot.share();
    const level = Math.min(16, levelFor(radius, 1 / WINDOW.quality.down));
    const off = (lot.between(0, 4) / radius) * DEGREES;
    const circle: Circle = {
      middle: placeFrom(middle, Math.min(180, off), lot.between(0, 360)),
      degrees: Math.min(89, (lot.share() ** 2 * DEGREES) / radius),
    };
    const sight = { axes, at: spot, radius, halves, perspective };
    const isNear = nearTo(circle);
    const shows = [level, Math.max(0, level - 1)].some((one) => tilesIn(sight, one).some(isNear));
    const isShown = showsAnyOf(circle, axes, { at: spot, radius, perspective, level }, halves);
    if (shows) expect(isShown, JSON.stringify({ circle, middle, spot, radius, perspective })).toBe(true);
    if (shows) count.shown += 1;
    else if (isShown) count.keptInVain += 1;
    else count.leftOut += 1;
  }
  expect(count.shown).toBeGreaterThan(300);
  expect(count.leftOut).toBeGreaterThan(3 * count.keptInVain);
});

describe('on a globe of 15 plates', { timeout: 60_000 }, () => {
  const { world, known } = platedWorld(15, 7n);
  const [round, bare] = [known(true), known(false)];
  const lots = lotsOf(world, 93n);
  const views = Array.from({ length: 40 }, () => lots.viewOfGround());
  const eachOf = (needs: readonly (Need | PageAddress)[]) => {
    return new Set(needs.map((need) => JSON.stringify(need)));
  };

  test('a picture is the same with the circles as without them, and rests on no other page', () => {
    let [some, all] = [0, 0];
    for (const view of views) {
      const [plan, slow] = [planOf(round, view, WINDOW), planOf(bare, view, WINDOW)];
      expect(plan.globes).toEqual(slow.globes);
      const [asked, askedSlowly] = [eachOf(plan.restsOn.directory), eachOf(slow.restsOn.directory)];
      expect([...asked].filter((address) => !askedSlowly.has(address))).toEqual([]);
      // A globe that is seen as a whole shows most of its plates. There is little to leave out.
      if (!plan.globes.some(({ radius }) => radius > 1)) continue;
      some += asked.size;
      all += askedSlowly.size;
    }
    expect(all).toBeGreaterThan(200);
    expect(some).toBeLessThan(0.9 * all);
  });

  const GOING: Going = { zoom: 0.5, hand: [0, 0] };
  const WAIT = 170;

  /** What the loader would ask for, in the order that it asks for it. */
  const askedFor = (known: Known, view: View) => {
    const next = nextPages(known, view, WINDOW, { going: GOING, wait: WAIT }, () => false);
    return [...next].filter((need) => typeof need !== 'string');
  };

  test('a whole picture needs no more pages of the directory than the limit', () => {
    const { atMostPages } = limits.line.directoryInAll;
    const counts = views.map((view) => {
      return planOf(round, view, WINDOW).restsOn.directory.filter(({ holds }) => holds === 'tiles').length;
    });
    expect(Math.max(...counts)).toBeLessThanOrEqual(atMostPages);
    // What one level needs along one set of axes would not be enough.
    expect(Math.max(...counts)).toBeGreaterThan(limits.line.directory.atMostPages);
  });

  test('the loader asks for the same tiles in the same order, but for coarse ones of what no picture shows', () => {
    let [left, all] = [0, 0];
    for (const view of views.slice(0, 15)) {
      const [asked, askedSlowly] = [askedFor(round, view), askedFor(bare, view)];
      const isAsked = eachOf(asked);
      const [same, others] = [true, false].map((is) => {
        return askedSlowly.filter((need) => isAsked.has(JSON.stringify(need)) === is);
      });
      expect(asked).toEqual(same);
      const shown = [0, 150, 300, 450].flatMap((ms) => {
        const plan = planOf(bare, viewAfter(bare, view, WINDOW, GOING, WAIT + ms), WINDOW);
        return plan.restsOn.pages;
      });
      for (const need of others ?? []) expect(shown).not.toContain('tile' in need ? need.tile : need);
      left += others?.length ?? 0;
      all += askedSlowly.length;
    }
    expect(all).toBeGreaterThan(300);
    expect(left).toBeLessThan(0.02 * all);
  });

  test('with no page of the directory held, it asks for fewer of them, and for no other', () => {
    const empty = (known: Known): Known => ({ ...known, tiles: () => undefined });
    let [some, all] = [0, 0];
    for (const view of views) {
      const asked = eachOf(askedFor(empty(round), view));
      const askedSlowly = eachOf(askedFor(empty(bare), view));
      expect([...asked].filter((need) => !askedSlowly.has(need))).toEqual([]);
      some += asked.size;
      all += askedSlowly.size;
    }
    expect(some).toBeLessThan(0.9 * all);
  });
});
