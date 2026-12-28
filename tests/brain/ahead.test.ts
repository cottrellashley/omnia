import { describe, expect, test } from 'vitest';
import { tileOver } from '../../contract/pages.ts';
import { addSpan, compareDates, spanOf, toNanoseconds } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { AT_REST, type Going, nextPages, viewAfter } from '../../engine/brain/ahead.ts';
import { pagesOf } from '../../engine/brain/cuts.ts';
import { zoomTo } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { isSettled, type Need, type Plan } from '../../engine/plan/plan.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, type Held, isIn, knownIn, NOTHING_HELD, withAll } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * What is asked for next, and what is there once it has come. The order of the tiles of one map is tested in
 * `order.test.ts`. Here it goes by the pictures that really lie ahead of a view, down to the pages of each tile.
 */

/** How long it takes until a page that is asked for now can be drawn, in ms. */
const WAIT = 170;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = finelyMapped(tinyWorld(name));
  const block = blockOf(world);
  /** All of it, held at once. */
  const known = knownIn(block);
  const { present, ruler } = world.release;

  /** All the pages that are given while none of them comes, in order. */
  function given(held: Held, view: View, going: Going): Need[] {
    const asked: Need[] = [];
    let now = held;
    const isComing = (page: Need) => isIn(now, page);
    for (const page of nextPages(knownIn(block, held), view, WINDOW, { going, wait: WAIT }, isComing)) {
      asked.push(page);
      now = withAll(now, [page]);
    }
    return asked;
  }

  /** Loads all that is asked for and starts anew when it has come, until there is nothing more to ask for. */
  function loaded(view: View, going: Going, first = NOTHING_HELD): { held: Held; answers: Need[][] } {
    let held = first;
    const answers: Need[][] = [];
    while (answers.length < 12) {
      const next = given(held, view, going);
      if (next.length === 0) return { held, answers };
      held = withAll(held, next);
      answers.push(next);
    }
    throw new Error(`After twelve answers there is more to ask for: ${JSON.stringify(view)}`);
  }

  /** How many levels the worst place in a picture lies behind it. */
  function furthestBehind({ globes }: Plan): number {
    const layers = globes.flatMap((globe) => globe.layers);
    const behind = layers.flatMap(({ level, tiles }) => {
      return tiles.map(({ shown, over }) => (shown ? level - (over?.level ?? level) : 99));
    });
    return Math.max(0, ...behind);
  }

  /** A view that goes on in one way or another, or in several at once. */
  function onTheMove(lots: Lots): { readonly view: View; readonly going: Going } {
    const speed = () => (lots.isSo() ? 0 : lots.between(-1.5, 1.5));
    const days = lots.isSo() ? 0 : Math.trunc(10 ** lots.between(0, 11)) * lots.oneOf([1, -1]);
    return {
      view: { ...lots.viewOfGround(), pace: { days, nanoseconds: 0 } },
      going: { zoom: speed(), hand: [speed(), speed()] },
    };
  }

  test('a view that stands still stays the same one, and else it goes on by its speeds', () => {
    const lots = lotsOf(world, 101n);
    for (let at = 0; at < 300; at += 1) {
      const view = lots.view();
      expect(viewAfter(known, view, WINDOW, AT_REST, 400)).toBe(view);
      const zoom = lots.between(-2, 2);
      const { width } = viewAfter(known, view, WINDOW, { zoom, hand: [0, 0] }, 400);
      const wide = Math.min(ruler.largest, Math.max(ruler.smallest, view.width * 10 ** (0.4 * zoom)));
      expect(width / wide).toBeCloseTo(1, 12);
      const pace = { days: lots.whole(-90, 90), nanoseconds: lots.whole(0, 1000) };
      const later = addSpan(view.date, spanOf(toNanoseconds(pace) * 400n, 1000n));
      const { date } = viewAfter(known, { ...view, pace }, WINDOW, AT_REST, 400);
      if (compareDates(later, present) < 0 && compareDates(later, world.release.start) > 0) {
        expect(date).toEqual(later);
      }
    }
  });

  test('at rest, whoever takes all of it has a settled picture, and one that is true round it and on the way out', () => {
    const lots = lotsOf(world, 102n);
    let [behind, finer] = [0, 0];
    for (let at = 0; at < 60; at += 1) {
      const view = lots.viewOfGround();
      const { held, answers } = loaded(view, AT_REST);
      // The page of a thing, then what lies round it with the directory of its maps, and then the tiles.
      expect(answers.length, JSON.stringify(view)).toBeLessThanOrEqual(3);
      const now = knownIn(block, held);
      const plan = planOf(now, view, WINDOW);
      expect(isSettled(plan)).toBe(true);
      expect(plan, JSON.stringify(view)).toEqual(planOf(known, view, WINDOW));
      for (const [times, levels] of [
        [2, 1],
        [4, 2],
        [8, 2],
        [16, 2],
      ] as const) {
        const wider = furthestBehind(planOf(now, zoomTo(known, view, view.width * times), WINDOW));
        expect(wider, `${times} times as wide as ${JSON.stringify(view)}`).toBeLessThanOrEqual(levels);
        if (wider > 0) behind += 1;
      }
      // On the way in nobody waits for what the directory says of the quarters of a tile.
      for (const { of, map, level, tiles } of plan.globes.flatMap(({ of, layers }) =>
        layers.map((layer) => ({ of, ...layer })),
      )) {
        const { finest = 0 } = known.outside(of)?.maps.find((one) => one.name === map) ?? {};
        for (const { tile, shown } of level < finest ? tiles : []) {
          if (typeof shown?.now !== 'object') continue;
          const quarter = { face: tile.face, level: level + 1, x: 2 * tile.x + 1, y: 2 * tile.y };
          expect(now.tiles(of, map, tileOver(quarter)), JSON.stringify(view)).toBeDefined();
          finer += 1;
        }
      }
    }
    expect(behind).toBeGreaterThan(50);
    expect(finer).toBeGreaterThan(500);
  });

  function isOfDirectory(page: Need): boolean {
    return 'directory' in page && page.directory.holds === 'tiles';
  }

  test('on the move, the pictures that lie ahead are true once it has come', () => {
    const lots = lotsOf(world, 103n);
    let moved = 0;
    for (let at = 0; at < 60; at += 1) {
      const { view, going } = onTheMove(lots);
      const now = knownIn(block, loaded(view, going).held);
      for (const ms of [0, 150, 300]) {
        const later = viewAfter(known, view, WINDOW, going, WAIT + ms);
        const words = `after ${ms} ms, with ${JSON.stringify(going)} from ${JSON.stringify(view)}`;
        const plan = planOf(now, later, WINDOW);
        if (ms > 0) expect(furthestBehind(plan), words).toBeLessThanOrEqual(2);
        if (JSON.stringify(later) !== JSON.stringify(view) && plan.globes.length > 0) moved += 1;
      }
    }
    expect(moved).toBeGreaterThan(50);
  });

  test('first come the pages that say what is there, and none comes twice or while it is here', () => {
    const lots = lotsOf(world, 104n);
    for (let at = 0; at < 60; at += 1) {
      const { view, going } = onTheMove(lots);
      const { answers } = loaded(view, going);
      const some = answers.flat().filter(() => lots.isSo());
      const held = withAll(NOTHING_HELD, some);
      const next = given(held, view, going);
      expect(next.filter((page) => isIn(held, page))).toEqual([]);
      const isOfMap = next.map((page) => 'tile' in page || isOfDirectory(page));
      expect(isOfMap).toEqual(isOfMap.toSorted((a, b) => Number(a) - Number(b)));
      expect(new Set(next.map((page) => JSON.stringify(page))).size).toBe(next.length);
    }
  });

  test('whoever loads is asked about every page that is wanted, also about those that are here', () => {
    const lots = lotsOf(world, 105n);
    let count = 0;
    for (let at = 0; at < 60; at += 1) {
      const view = lots.viewOfGround();
      const about = new Set<string>();
      const next = nextPages(known, view, WINDOW, { going: AT_REST, wait: WAIT }, (page) => {
        if ('tile' in page) about.add(page.tile);
        return true;
      });
      expect([...next]).toEqual([]);
      const { globes } = planOf(known, view, WINDOW);
      const shown = globes.flatMap(({ layers }) =>
        layers.flatMap(({ tiles }) => tiles.map(({ shown }) => shown)),
      );
      const drawn = shown.flatMap((shown) => (shown ? [...pagesOf(shown)] : []));
      expect(drawn.filter((page) => !about.has(page))).toEqual([]);
      count += drawn.length;
    }
    expect(count).toBeGreaterThan(500);
  });
});
