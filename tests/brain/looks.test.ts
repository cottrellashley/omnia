import { describe, expect, test } from 'vitest';
import { pageOfLooksAt } from '../../contract/looks.ts';
import type { Id } from '../../contract/names.ts';
import type { MapOutside } from '../../contract/outside.ts';
import type { PageName } from '../../contract/pages.ts';
import { compareDates, type ExactDate, inSeconds, spanBetween } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { AT_REST, nextPages, viewAfter } from '../../engine/brain/ahead.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { isSettled, type Need, type Plan } from '../../engine/plan/plan.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import {
  blockOf,
  datesOfLooks,
  type Held,
  HISTORY,
  isIn,
  knownIn,
  NOTHING_HELD,
  withAll,
  withHistory,
} from './known.ts';
import { lotsOf, WINDOW } from './views.ts';

/*
 * A globe that changes on very many dates has pages of its own for its coarse look on all but the last of them. Here every
 * map of both tiny worlds has a look for each of 80 dates, and the grid of each look bears its number.
 */

/** How long it takes until a page that is asked for now can be drawn, in ms. */
const WAIT = 170;

const STILL = { days: 0, nanoseconds: 0 };

describe.for(WORLDS)('tiny world %s, with a long history', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const block = withHistory(blockOf(world));
  const known = knownIn(block);
  const children = [...block.outsides.values()].flat().filter(({ outside }) => outside.body);
  const maps = children.flatMap(({ outside, earlier = [] }) => {
    return outside.maps.map((map, at) => {
      const { until, levels } = earlier[at] as (typeof earlier)[number];
      return { outside, map, until, levels, dates: datesOfLooks(block, outside, map) };
    });
  });

  /** The balls in a picture with their looks: for each map that shows, the page and the number of the key. */
  function looksIn({ things }: Plan) {
    return things.flatMap(({ thing, ball }) => {
      return (ball?.layers ?? []).flatMap(({ map, faces }) => {
        return faces.flatMap(({ now }) => (typeof now === 'object' ? [{ thing, map, ...now }] : []));
      });
    });
  }

  function mapOf(thing: Id, name: string) {
    const found = maps.find(({ outside, map }) => outside.id === thing && map.name === name);
    if (!found) throw new Error(`"${thing}" has no map "${name}".`);
    return found;
  }

  /** The number of the last key that a date has reached. */
  function keyAt(dates: readonly ExactDate[], date: ExactDate): number {
    return dates.findLastIndex((from) => compareDates(from, date) <= 0);
  }

  /** A view from which a ball is a disc that nobody has begun to go into, on a date of its map. */
  function viewFromAfar(
    lots: ReturnType<typeof lotsOf>,
    date?: (map: MapOutside, dates: ExactDate[]) => ExactDate,
  ) {
    const { outside, map, dates } = lots.oneOf(maps);
    const radius = Math.max(...(outside.body?.phases.map(({ radius }) => radius) ?? []));
    const [first, last] = [dates[0] as ExactDate, dates.at(-1) as ExactDate];
    // The keys lie closer together the later they are, and so do these dates.
    const back = Math.round((last.day - first.day) * lots.between(0, 1) ** 3);
    const own = date?.(map, dates) ?? { day: last.day - back, nanoseconds: 0 };
    const view = lots.viewOf(outside.id);
    return { ...view, date: own, width: radius * lots.between(10, 200), pace: STILL };
  }

  function loaded(view: View): Held {
    let held = NOTHING_HELD;
    for (let answers = 0; answers < 12; answers += 1) {
      const asked: Need[] = [];
      let now = held;
      const isComing = (page: Need) => isIn(now, page);
      for (const page of nextPages(
        knownIn(block, held),
        view,
        WINDOW,
        { going: AT_REST, wait: WAIT },
        isComing,
      )) {
        if (typeof page === 'string') continue;
        asked.push(page);
        now = withAll(now, [page]);
      }
      if (asked.length === 0) return held;
      held = now;
    }
    throw new Error(`After twelve answers there is more to ask for: ${JSON.stringify(view)}`);
  }

  test('a ball at rest shows the last look that its date has reached, whichever page tells it', () => {
    const lots = lotsOf(world, 181n);
    const count = { early: 0, late: 0 };
    for (let at = 0; at < 400; at += 1) {
      const view = viewFromAfar(lots);
      const plan = planOf(known, view, WINDOW);
      for (const { thing, map, page, grid } of looksIn(plan)) {
        const { dates, until, levels } = mapOf(thing, map);
        expect(grid, JSON.stringify(view)).toBe(keyAt(dates, view.date));
        const isEarly = compareDates(view.date, until) < 0;
        if (isEarly) expect(page).toBe(pageOfLooksAt(levels[0] ?? [], view.date)?.page);
        expect(plan.restsOn.pages).toContain(page);
        count[isEarly ? 'early' : 'late'] += 1;
      }
    }
    expect(Math.min(...Object.values(count))).toBeGreaterThan(50);
  });

  /** What is held without some pages. */
  function without({ pages, directory }: Held, gone: (page: PageName) => boolean): Held {
    return { pages: new Set([...pages].filter((page) => !gone(page))), directory };
  }

  test('a picture asks for the page of its date, and until that comes nothing from another age stands in', () => {
    const lots = lotsOf(world, 182n);
    const count = { 'stood in': 0, 'not here yet': 0 };
    for (let at = 0; at < 200; at += 1) {
      const view = viewFromAfar(lots);
      const all = loaded(view);
      const settled = planOf(knownIn(block, all), view, WINDOW);
      expect(isSettled(settled), JSON.stringify(view)).toBe(true);
      expect(settled.things).toEqual(planOf(known, view, WINDOW).things);
      const early = looksIn(settled).filter(({ thing, map }) => {
        return compareDates(view.date, mapOf(thing, map).until) < 0;
      });
      const own = new Set(early.map(({ page }) => page));
      // What is left of the looks is the page that tells the whole history of each map, on fewer dates.
      const plan = planOf(
        knownIn(
          block,
          without(all, (page) => own.has(page)),
        ),
        view,
        WINDOW,
      );
      expect(new Set(plan.needs.flatMap((need) => ('looks' in need ? [need.looks] : [])))).toEqual(own);
      for (const { thing, ball } of plan.things) {
        if (!ball || !early.some((look) => look.thing === thing)) continue;
        const layers = settled.things.find((other) => other.thing === thing)?.ball?.layers ?? [];
        const mayBeCoarse = layers.every(({ map, layer }) => {
          return mapOf(thing, map).map.layers.find(({ name }) => name === layer)?.change === 'grows';
        });
        expect(ball.areLooksHeld).toBe(mayBeCoarse);
        count[mayBeCoarse ? 'stood in' : 'not here yet'] += 1;
        if (!mayBeCoarse) expect(ball.layers).toEqual([]);
      }
      for (const { thing, map, grid, page } of looksIn(plan)) {
        const { dates, levels, until } = mapOf(thing, map);
        if (compareDates(view.date, until) >= 0) continue;
        expect(page).toBe(levels.at(-1)?.[0]?.page);
        const step = 2 ** (levels.length - 1);
        expect(grid).toBe(Math.floor(keyAt(dates, view.date) / step) * step);
      }
      // While time runs, that page is good enough for every layer.
      const running = { ...view, pace: { days: 1, nanoseconds: 0 } };
      const onTheWay = planOf(
        knownIn(
          block,
          without(all, (page) => own.has(page)),
        ),
        running,
        WINDOW,
      );
      expect(onTheWay.things.every(({ ball }) => !ball || ball.areLooksHeld)).toBe(true);
      // With neither of the two, nobody knows what lies on the ball.
      const nothing = without(all, (page) => block.looks.has(page));
      for (const { thing, ball } of planOf(knownIn(block, nothing), view, WINDOW).things) {
        if (!early.some((look) => look.thing === thing)) continue;
        expect(ball).toMatchObject({ areLooksHeld: false, layers: [] });
      }
    }
    expect(count['not here yet']).toBeGreaterThan(20);
  });

  /** How long the page with every key lasts that tells the date of a view, of the maps of its ball. */
  function daysOfPage({ chosen, date }: View): number {
    const own = maps.filter(({ outside }) => outside.id === chosen);
    const days = own.map(({ until, levels }) => {
      const { from = until, to = until } = pageOfLooksAt(levels[0] ?? [], date) ?? {};
      return compareDates(date, until) < 0 ? spanBetween(from, to).days : 0;
    });
    return Math.min(...days);
  }

  test('where time stops, what is true on that date is here, unless it ran through the history in a moment', () => {
    const lots = lotsOf(world, 186n);
    let early = 0;
    for (let at = 0; at < 150; at += 1) {
      const far = viewFromAfar(lots);
      const days = Math.floor(daysOfPage(far) / lots.between(0.25, 3));
      const pace = { days: lots.whole(0, 2) ? days : -days, nanoseconds: 0 };
      const stopped = { ...viewAfter(known, { ...far, pace }, WINDOW, AT_REST, WAIT), pace: STILL };
      // By then it may have come to another page, and that can be over in a moment.
      if (days === 0 || daysOfPage(stopped) < days / 4) continue;
      const plan = planOf(knownIn(block, loaded({ ...far, pace })), stopped, WINDOW);
      const whole = planOf(known, stopped, WINDOW);
      expect(plan.things, JSON.stringify({ ...far, pace })).toEqual(whole.things);
      // What a list or a search has chosen may still lie beside the picture, or behind the eye.
      const ball = whole.things.find(({ thing }) => thing === far.chosen)?.ball;
      if (!ball) continue;
      expect(ball.areLooksHeld).toBe(true);
      early += 1;
    }
    expect(early).toBeGreaterThan(40);
  });

  test('while time runs, the page that is asked for lasts a second of watching, and has the most keys of those', () => {
    const lots = lotsOf(world, 183n);
    const levelsRead = new Set<number>();
    for (let at = 0; at < 600; at += 1) {
      const days = Math.round((lots.whole(0, 2) ? 1 : -1) * 10 ** lots.between(0, 12));
      const view = { ...viewFromAfar(lots), pace: { days, nanoseconds: 0 } };
      for (const { thing, map, page } of looksIn(planOf(known, view, WINDOW))) {
        const { until, levels } = mapOf(thing, map);
        if (compareDates(view.date, until) >= 0) continue;
        const lasts = levels.map((links) => {
          const { from, to = until } = pageOfLooksAt(links, view.date) as { from: ExactDate; to?: ExactDate };
          return inSeconds(spanBetween(from, to)) / Math.abs(days * 86_400);
        });
        const enough = lasts.findIndex((seconds) => seconds >= 1);
        const level = enough < 0 ? levels.length - 1 : enough;
        expect(page, JSON.stringify(view)).toBe(pageOfLooksAt(levels[level] ?? [], view.date)?.page);
        levelsRead.add(level);
      }
    }
    expect(levelsRead.size).toBe(
      Math.ceil(Math.log2((HISTORY.keys - HISTORY.onAPage) / HISTORY.onAPage)) + 1,
    );
  });

  test('whoever runs over the edge of a page holds the next one before that', () => {
    const lots = lotsOf(world, 184n);
    let crossed = 0;
    for (let at = 0; at < 200; at += 1) {
      const way = lots.whole(0, 2) ? 1 : -1;
      const days = way * Math.round(10 ** lots.between(3, 10));
      // It gets to the edge a quarter of a second from now, while the next answers are on their way.
      const edge = (_: MapOutside, dates: ExactDate[]): ExactDate => {
        const date = lots.oneOf(dates.slice(1, HISTORY.keys - HISTORY.onAPage + 1));
        return { day: Math.round(date.day - days / 4), nanoseconds: 0 };
      };
      const view = { ...viewFromAfar(lots, edge), pace: { days, nanoseconds: 0 } };
      const held = loaded(view);
      const pagesAt = (plan: Plan) => new Set(looksIn(plan).map(({ page }) => page));
      const before = pagesAt(planOf(known, view, WINDOW));
      for (const ms of [0, 150, 300]) {
        const later = viewAfter(known, view, WINDOW, AT_REST, WAIT + ms);
        const [plan, whole] = [planOf(knownIn(block, held), later, WINDOW), planOf(known, later, WINDOW)];
        expect(plan.things, `after ${ms} ms, from ${JSON.stringify(view)}`).toEqual(whole.things);
        if ([...pagesAt(plan)].some((page) => !before.has(page))) crossed += 1;
      }
    }
    expect(crossed).toBeGreaterThan(40);
  });

  test('a globe that the view has gone into asks for its tiles, and has the look of its date behind them', () => {
    const lots = lotsOf(world, 185n);
    let early = 0;
    for (let at = 0; at < 100; at += 1) {
      const far = viewFromAfar(lots);
      const view = { ...far, width: far.width / 2000 };
      const plan = planOf(known, view, WINDOW);
      if (!plan.globes.some(({ of, gone }) => of === view.chosen && gone === 1)) continue;
      const all = loaded(view);
      const isGrid = (page: PageName) => !block.looks.has(page) && !block.outsides.has(page);
      // With all of its tiles and no look the picture is whole, and with no tile the look shows.
      const tiles = planOf(
        knownIn(
          block,
          without(all, (page) => block.looks.has(page)),
        ),
        view,
        WINDOW,
      );
      expect(tiles.needs.filter((need) => 'looks' in need && isOfChosen(need.looks, view))).toEqual([]);
      const looks = planOf(knownIn(block, without(all, isGrid)), view, WINDOW);
      const ball = looks.things.find(({ thing }) => thing === view.chosen)?.ball;
      expect(ball?.areLooksHeld, JSON.stringify(view)).toBe(true);
      for (const { thing, map, grid } of looksIn(looks)) {
        const { dates, until } = mapOf(thing, map);
        expect(grid).toBe(keyAt(dates, view.date));
        if (thing === view.chosen && compareDates(view.date, until) < 0) early += 1;
      }
    }
    expect(early).toBeGreaterThan(20);
  });

  /** Whether a page tells the coarse look of the chosen thing. */
  function isOfChosen(page: PageName, { chosen }: View): boolean {
    return maps.some(
      ({ outside, levels }) => outside.id === chosen && levels.flat().some((link) => link.page === page),
    );
  }
});
