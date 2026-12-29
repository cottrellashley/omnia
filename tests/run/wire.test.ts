import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { NUMBERS_IN_TILE } from '../../contract/grids.ts';
import type { View } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import { BEGINS_AFTER, COMES_OUT } from '../../engine/brain/coming.ts';
import { turnBy } from '../../engine/brain/hand.ts';
import { choose, type Widened, widened, zoomTo } from '../../engine/brain/moves.ts';
import { goNear } from '../../engine/brain/near.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { goTo } from '../../engine/brain/time.ts';
import { widestOn } from '../../engine/brain/whole.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import { PLACES } from '../../engine/run/held.ts';
import type { Screen } from '../../engine/run/screen.ts';
import { JUMP, pixelsApart } from '../brain/apart.ts';
import { knownFrom } from '../brain/cooked.ts';
import { type Lots, lotsOf, WINDOW, wayToGo } from '../brain/views.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { aboutAt } from '../oracles/about.ts';
import { draggedBy, type Hand } from '../oracles/hand.ts';
import { clicked, dated, zoomed } from '../oracles/moves.ts';
import { namesIn } from '../oracles/names.ts';
import { pictureOf } from '../oracles/picture.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { madeUpPools } from './made-up-pools.ts';
import { Visitor } from './visitor.ts';

/*
 * The engine from its port to its plans, as it is wired: the pages of the cook come over an imitated line of 30 Mbit/s
 * and 60 ms, and the brain works out its pictures from those that are here.
 */

afterEach(() => vi.unstubAllGlobals());

describe.each(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 4);
  const { name: release, firstView } = world.release;
  const thingPage = (of: string) => keyOf({ address: { release, holds: 'thing', of } });
  const isTile = (key: string) => 'grid' in (pages.get(key)?.unpacked ?? {});
  let whole: Cooked;
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  /** All of the release, held at once. */
  let known: Known;
  beforeAll(async () => {
    whole = await cooked(world);
    [pages, known] = await Promise.all([pagesOn(whole.shelf), knownFrom(whole)]);
  }, 60_000);

  /** A view of a ground, with no layer that this release does not have. */
  function viewOfGround(lots: Lots): View {
    const view = lots.viewOfGround();
    return { ...view, layers: view.layers.filter((layer) => world.release.layers.includes(layer)) };
  }

  /** Holds the last picture against the one that comes from all the pages of the release. */
  function expectWhole({ view, parts, window }: Visitor): void {
    expect(parts.plan?.needs).toEqual([]);
    expect(parts.plan, JSON.stringify(view)).toEqual(planOf(known, view, window));
  }

  test('it opens at the first view, and has all that this shows', () => {
    const visitor = new Visitor(new Host(pages), release);
    expect(visitor.untilSettled()).toBeLessThan(1_000);
    expect(visitor.view).toEqual(firstView);
    expectWhole(visitor);
  });

  /** One thing that a person does, and the view that the oracles make of it. */
  function randomMove(lots: Lots, view: View): { act(visitor: Visitor): void; exact: View } {
    switch (lots.whole(0, 4)) {
      case 0: {
        const id = lots.thing();
        return {
          act: (visitor) => visitor.act({ choose: id }),
          exact: id === view.chosen ? view : clicked(world, view, id),
        };
      }
      case 1: {
        const date = lots.date(view.chosen);
        return { act: (visitor) => visitor.act({ date }), exact: dated(world, view, date) };
      }
      case 2: {
        const hand: Hand = [lots.between(-0.4, 0.4), lots.between(-0.4, 0.4)];
        return {
          act: (visitor) => visitor.act({ turn: hand }),
          exact: draggedBy(world, view, hand, WINDOW),
        };
      }
      default: {
        const zoom = 2 ** lots.between(-6, 6);
        return {
          act: (visitor) => visitor.act({ zoom }),
          exact: zoomed(world, view, view.width * zoom),
        };
      }
    }
  }

  test('each thing that a person does gives the view of the oracles, and in the end all of it is here', () => {
    const lots = lotsOf(world, 1101n);
    const visitor = new Visitor(new Host(pages), release);
    visitor.untilSettled();
    let held = 0;
    for (let at = 0; at < 150; at += 1) {
      if (at % 6 === 0) {
        visitor.act({ open: viewOfGround(lots) });
        expect(visitor.untilSettled()).toBeLessThan(2_000);
      }
      const before = visitor.view;
      const { act, exact } = randomMove(lots, before);
      act(visitor);
      expect(visitor.untilSettled()).toBeLessThan(2_000);
      const { view, shown } = visitor;
      const words = `from ${JSON.stringify(before)} to ${JSON.stringify(view)}, and not ${JSON.stringify(exact)}`;
      expect(visitor.refused, words).toEqual([]);
      expect([view.chosen, view.date], words).toEqual([exact.chosen, exact.date]);
      expect(shown?.chosen, words).toEqual(aboutAt(world, view.chosen, view.date));
      expectWhole(visitor);
      expect(view.pin.rides, words).toBe(exact.pin.rides);
      // What lies further off than a thousand million widths is not reached from the picture as it stands.
      if (wayToGo(exact, pictureOf(world, before)) > 0.99e9) continue;
      expect(pixelsApart(world, view, exact), words).toBeLessThan(JUMP);
      held += 1;
    }
    expect(held).toBeGreaterThan(120);
  });

  /** What an action makes of a view where all pages are here. Only a date changes the date, and few things the width. */
  function after({ view, inFull }: Widened, action: Action): Widened {
    const { smallest } = world.release.ruler;
    if ('date' in action) {
      const { date, doubt, over } = action;
      const next = (doubt ? goNear(known, view, date, doubt, over) : goTo(known, view, date))?.view as View;
      expect(next).toMatchObject({ width: view.width, ...(!doubt && { date }) });
      return widened(known, next, view.date, inFull) as Widened;
    }
    let next: View | undefined;
    if ('zoom' in action) next = zoomTo(known, view, view.width * action.zoom);
    else if ('turn' in action) next = turnBy(known, view, WINDOW, action.turn);
    else if ('choose' in action) next = choose(known, view, action.choose);
    if (!next) throw new Error(`Nothing came of ${JSON.stringify(action)}.`);
    expect(next.date).toEqual(view.date);
    // The width is measured at what is chosen. A turn can let go of that, and so choose the body that it lies on.
    if ('zoom' in action) {
      const widest = widestOn(known, view.chosen, view.date);
      expect(next.width).toBe(Math.min(widest, Math.max(smallest, view.width * action.zoom)));
    } else if (next.chosen === view.chosen) expect(next.width).toBe(view.width);
    return { view: next, ...(next.width === view.width && inFull !== undefined && { inFull }) };
  }

  test('nothing but a date changes the date, and nothing but a zoom, another choice or a whole of another size the width, over 10,000 actions', () => {
    const lots = lotsOf(world, 1105n);
    const actions = new Map<number, Action>();
    /** What each picture shows, and what the actions make of the one before it where all pages are here. */
    let pictures: { readonly now: View; readonly exact: View }[] = [];
    let last: Widened = { view: firstView };
    const visitor = new Visitor(new Host(pages), release, {
      sees({ done, view: now }) {
        const exact = done.reduce((stands, number) => after(stands, actions.get(number) as Action), last);
        pictures.push({ now, exact: exact.view });
        last = { ...exact, view: now };
      },
    });
    visitor.untilSettled();
    let atOnce = 0;
    for (let at = 0; at < 1_000; at += 1) {
      for (let more = 0; more < 10; more += 1) {
        const kind = lots.whole(0, 4);
        let action: Action = { choose: lots.thing() };
        if (kind === 0) action = { zoom: 2 ** lots.between(-20, 20) };
        else if (kind === 1) {
          const doubt = { days: lots.whole(0, 400), nanoseconds: 0 };
          const over = { on: firstView.chosen, at: [lots.between(-180, 180), 20], width: 1e5 } as const;
          const near = { doubt, ...(lots.whole(0, 1) && { over }) };
          action = { date: lots.date(lots.thing()), ...(lots.whole(0, 1) && near) };
        } else if (kind === 2) action = { turn: [lots.between(-0.5, 0.5), lots.between(-0.5, 0.5)] };
        actions.set(actions.size + 1, action);
        visitor.act(action);
      }
      visitor.goOn(17);
      for (const { now, exact } of pictures) {
        expect(now.date).toEqual(exact.date);
        // Which plate the pin rides is known a little later here, and that changes the last digits of a width.
        expect(Math.abs(now.width / exact.width - 1)).toBeLessThan(1e-9);
      }
      pictures = [];
      if (visitor.waiting === 0) atOnce += 1;
    }
    // A move waits only where a page says what becomes of the chosen thing, and that page is not here yet.
    expect(atOnce).toBeGreaterThan(500);
    // What was chosen while another choice still waited is refused, and nothing else is.
    expect(visitor.refused.filter(({ refused }) => !('choose' in refused))).toEqual([]);
    expect(visitor.untilSettled()).toBeLessThan(2_000);
  });

  test('what took place is asked for once and told once, and the first picture never waits for it', () => {
    const key = keyOf({ address: { release, holds: 'times', piece: 0 } });
    const requests = (host: Host) => host.asked.filter((asked) => asked.key === key);
    const host = new Host(pages);
    const visitor = new Visitor(host, release);
    const settled = visitor.untilSettled();
    const late = new Host(pages);
    late.lateOf = (asked) => (asked === key ? 5_000 : 0);
    expect(new Visitor(late, release).untilSettled()).toBe(settled);
    visitor.goOn(1_000);
    const ids = visitor.happened.map((happened) => happened.map(({ id }) => id).sort());
    expect(ids).toEqual([world.happenings.map(({ id }) => id).sort()]);
    // It stays for the whole visit, however far somebody goes.
    const lots = lotsOf(world, 1105n);
    for (let at = 0; at < 20; at += 1) {
      randomMove(lots, visitor.view).act(visitor);
      visitor.untilSettled();
    }
    expect(visitor.happened).toHaveLength(1);
    expect(requests(host)).toHaveLength(1);
  });

  test('a release whose index of what took place is missing goes on without it', () => {
    const without = new Map(pages);
    expect(without.delete(keyOf({ address: { release, holds: 'times', piece: 0 } }))).toBe(true);
    const visitor = new Visitor(new Host(without), release);
    visitor.untilSettled();
    visitor.goOn(1_000);
    expect(visitor.happened).toEqual([[]]);
    expect(visitor.shown?.settled).toBe('yes');
  });

  test('a link to a thing that is not there opens the first view, after one request for that thing', () => {
    const host = new Host(pages);
    const visitor = new Visitor(host, release, { first: { ...firstView, chosen: 'nobody' } });
    visitor.untilSettled();
    expect(visitor.view).toEqual(firstView);
    expect(visitor.refused).toMatchObject([{ number: 1, why: [{ path: ['chosen'] }] }]);
    expect(host.asked.filter(({ key }) => key === thingPage('nobody'))).toHaveLength(1);
    expect(
      host.asked.filter(({ key }) => key === keyOf({ address: { release, holds: 'root' } })),
    ).toHaveLength(1);
  });

  test('whoever looks for a name gets the index then and no sooner, once, and the picture stays as it is', () => {
    const host = new Host(pages);
    const visitor = new Visitor(host, release);
    visitor.untilSettled();
    const index = keyOf({ address: { release, holds: 'names', piece: 0 } });
    const asksForIndex = () => host.asked.filter(({ key }) => key === index).length;
    expect(asksForIndex()).toBe(0);
    const { shown } = visitor;
    const names = [...new Set(namesIn(world).map(({ name }) => name))];
    expect(names.length).toBeGreaterThan(3);
    for (const find of names) visitor.act({ find });
    visitor.act({ find: 'nobody at all' });
    visitor.untilSettled();
    const answers = visitor.found.map(({ typed, found }) => [
      typed,
      found.some(({ name }) => name === typed),
    ]);
    expect(answers).toEqual([...names.map((name) => [name, true]), ['nobody at all', false]]);
    expect([asksForIndex(), visitor.shown?.view]).toEqual([1, shown?.view]);
    // It is at hand now, so the answer comes with the next picture.
    visitor.act({ find: '' });
    visitor.goOn(20);
    expect(visitor.found.at(-1)?.typed).toBe('');
    expect(new Set(visitor.found.at(-1)?.found.map(({ name }) => name))).toEqual(new Set(names));
    expect(asksForIndex()).toBe(1);
  });

  test('where nothing has a name, a search finds nothing and does not wait for ever', () => {
    const index = keyOf({ address: { release, holds: 'names', piece: 0 } });
    const nameless = new Map([...pages].filter(([key]) => key !== index));
    expect(nameless.size).toBe(pages.size - 1);
    const visitor = new Visitor(new Host(nameless), release);
    visitor.act({ find: 'moon' });
    visitor.untilSettled();
    expect(visitor.found).toEqual([{ found: [], typed: 'moon', number: 1 }]);
  });

  test('the first tiles of a link are asked for after two answers in a row, and the root is in the first', () => {
    const lots = lotsOf(world, 1102n);
    const after: number[] = [];
    for (let at = 0; at < 30; at += 1) {
      const view = viewOfGround(lots);
      const host = new Host(pages);
      const visitor = new Visitor(host, release, { first: view });
      expect(visitor.untilSettled()).toBeLessThan(1_000);
      expect(visitor.refused, JSON.stringify(view)).toEqual([]);
      expectWhole(visitor);
      const tiles = host.asked.filter(({ key }) => visitor.pages.includes(key) && isTile(key));
      if (tiles.length > 0) after.push(Math.min(...tiles.map(({ after }) => after)));
    }
    expect(after.length).toBeGreaterThan(10);
    expect(new Set(after)).toEqual(new Set([2]));
  });

  test('after a lost chip the same plan is back, and nothing comes over the line', () => {
    const lots = lotsOf(world, 1103n);
    const host = new Host(pages);
    const visitor = new Visitor(host, release, { first: viewOfGround(lots) });
    for (let at = 0; at < 8; at += 1) {
      visitor.untilSettled();
      randomMove(lots, visitor.view).act(visitor);
    }
    visitor.untilSettled();
    host.asked.length = 0;
    const other = new Visitor(host, release, { first: visitor.view });
    // All of it is at hand, and comes out over the first picture.
    expect(other.untilSettled()).toBeLessThan(100 + 1000 * (BEGINS_AFTER + COMES_OUT));
    expect(other.view).toEqual(visitor.view);
    expect(other.parts.plan).toEqual(visitor.parts.plan);
    // The root speaks of the first thing, so nobody asked for the page of that before. A link asks beside the root.
    expect(host.asked.filter(({ key }) => key !== thingPage(firstView.chosen))).toEqual([]);
  });

  test('what found no room to wait in for a chip comes as soon as there is one, though nobody moves the view', () => {
    const screen: Screen = {
      pools: madeUpPools().pools,
      drawnAt: (size) => size,
      often: 'as a rule',
      leansBack: false,
      late: () => {},
      leavesOut: () => false,
      prepareForGround: () => undefined,
      isWhole: true,
      hasMore: false,
      draw: () => {},
      canDraw: () => true,
      prepareForSample: () => {},
    };
    const lots = lotsOf(world, 1105n);
    let without = 0;
    for (let nth = 0; nth < 6; nth += 1) {
      const visitor = new Visitor(new Host(pages), release, {
        first: viewOfGround(lots),
        screen,
        opensAfter: 1_500,
        // One tile finds room, and no other.
        places: { ...PLACES, waiting: 1.5 * NUMBERS_IN_TILE },
      });
      visitor.goOn(1_400);
      expect(visitor.shown?.settled).toBe('not here yet');
      without += visitor.parts.plan?.needs.length ?? 0;
      expect(visitor.untilSettled()).toBeLessThan(1_500);
      expectWhole(visitor);
    }
    expect(without).toBeGreaterThan(10);
  });

  test('a larger window has what it shows more, though nobody moves the view', () => {
    const visitor = new Visitor(new Host(pages), release, { first: viewOfGround(lotsOf(world, 1104n)) });
    visitor.untilSettled();
    visitor.goOn(500);
    visitor.resize({ across: 2560, down: 1440 });
    visitor.goOn(20);
    expect(visitor.untilSettled()).toBeLessThan(1_000);
    expect(visitor.shown?.quality).toMatchObject({ across: 2560, down: 1440 });
    expectWhole(visitor);
  });

  test('where no release lies, it says so once, and asks once', () => {
    const host = new Host(new Map());
    const visitor = new Visitor(host, release);
    expect(() => visitor.goOn(1_000)).toThrow(`No release "${release}" lies at the address`);
    visitor.goOn(1_000);
    expect(host.asked).toHaveLength(1);
    expect(visitor.shown).toBeUndefined();
  });
});
