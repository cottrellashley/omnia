import { describe, expect, test } from 'vitest';
import { shortestAt } from '../../contract/tiles-by-date.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { AT_REST, nextPages, viewAfter } from '../../engine/brain/ahead.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { isSettled, type Need } from '../../engine/plan/plan.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import {
  blockOf,
  cutByDate,
  finelyMapped,
  furthestBehind,
  type Held,
  isIn,
  knownIn,
  NOTHING_HELD,
  withAll,
} from './known.ts';
import { lotsOf, WINDOW } from './views.ts';

/*
 * A map with very many dates has pages of the directory for each piece of them. Here both tiny worlds are cut so finely
 * that every key begins a piece. Whoever looks must not see where one ends.
 */

/** How long it takes until a page that is asked for now can be drawn, in ms. */
const WAIT = 170;

describe.for(WORLDS)('tiny world %s, cut by date', { timeout: 60_000 }, (name) => {
  const world = finelyMapped(tinyWorld(name));
  const [whole, cut] = [blockOf(world), cutByDate(blockOf(world))];
  const [knownWhole, knownCut] = [knownIn(whole), knownIn(cut)];

  /** Loads all that is asked for and starts anew when it has come, until there is nothing more to ask for. */
  function loaded(view: Parameters<typeof nextPages>[1], going = AT_REST): Held {
    let held = NOTHING_HELD;
    for (let answers = 0; answers < 12; answers += 1) {
      const asked: Need[] = [];
      let now = held;
      const isComing = (page: Need) => isIn(now, page);
      for (const page of nextPages(knownIn(cut, held), view, WINDOW, { going, wait: WAIT }, isComing)) {
        if (typeof page === 'string') continue;
        asked.push(page);
        now = withAll(now, [page]);
      }
      if (asked.length === 0) return held;
      held = now;
    }
    throw new Error(`After twelve answers there is more to ask for: ${JSON.stringify(view)}`);
  }

  /** The dates on which the pieces of any map begin, without the first of each. */
  const edges = [...cut.things.values()].flatMap(({ way }) => {
    return way.flatMap(({ id, maps }) => {
      return maps.flatMap((map) => (map.pieces?.starts ?? []).slice(1).map((date) => ({ id, map, date })));
    });
  });

  test('a picture that stands is the same as from pages that tell all dates', () => {
    const lots = lotsOf(world, 171n);
    let globes = 0;
    for (let at = 0; at < 400; at += 1) {
      const view = { ...lots.viewOfGround(), pace: { days: 0, nanoseconds: 0 } };
      const [one, other] = [planOf(knownWhole, view, WINDOW), planOf(knownCut, view, WINDOW)];
      expect(other.globes, JSON.stringify(view)).toEqual(one.globes);
      expect(new Set(other.restsOn.pages)).toEqual(new Set(one.restsOn.pages));
      globes += one.globes.length;
    }
    expect(globes).toBeGreaterThan(300);
  });

  test('whoever stands still and takes all that is asked for has a settled picture', () => {
    const lots = lotsOf(world, 172n);
    for (let at = 0; at < 40; at += 1) {
      const view = { ...lots.viewOfGround(), pace: { days: 0, nanoseconds: 0 } };
      const plan = planOf(knownIn(cut, loaded(view)), view, WINDOW);
      expect(isSettled(plan), JSON.stringify(view)).toBe(true);
      expect(plan.globes).toEqual(planOf(knownCut, view, WINDOW).globes);
    }
  });

  test('whoever runs over the start of a piece holds its pages before that', () => {
    const lots = lotsOf(world, 173n);
    let crossed = 0;
    for (const { id, map, date } of edges) {
      for (const way of [1, -1, 1, -1, 1, -1]) {
        // It gets there a quarter of a second from now, while the next answers are on their way.
        const days = way * 10 ** lots.between(3, 8);
        const start: ExactDate = { day: Math.round(date.day - days / 4), nanoseconds: 0 };
        const view = { ...lots.viewOf(id), date: start, pace: { days: Math.round(days), nanoseconds: 0 } };
        const held = loaded(view);
        for (const ms of [150, 300]) {
          const later = viewAfter(knownCut, view, WINDOW, AT_REST, WAIT + ms);
          if (shortestAt(map, later.date) === shortestAt(map, start)) continue;
          const plan = planOf(knownIn(cut, held), later, WINDOW);
          expect(furthestBehind(plan), `after ${ms} ms, from ${JSON.stringify(view)}`).toBeLessThanOrEqual(2);
          crossed += plan.globes.length;
        }
      }
    }
    expect(crossed).toBeGreaterThan(50);
  });
});
