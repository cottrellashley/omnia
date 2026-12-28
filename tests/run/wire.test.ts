import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import { JUMP, pixelsApart } from '../brain/apart.ts';
import { knownFrom } from '../brain/cooked.ts';
import { type Lots, lotsOf, WINDOW } from '../brain/views.ts';
import { type Cooked, coarser, cooked } from '../cook/cooked.ts';
import { aboutAt } from '../oracles/about.ts';
import { draggedBy, type Hand } from '../oracles/hand.ts';
import { clicked, dated, zoomed } from '../oracles/moves.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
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
      if (Math.hypot(...(exact.away?.by ?? [])) > 1e9) continue;
      expect(pixelsApart(world, view, exact), words).toBeLessThan(JUMP);
      held += 1;
    }
    expect(held).toBeGreaterThan(120);
  });

  test('nothing but a date changes the date, and nothing but a zoom the width, over 10,000 actions', () => {
    const lots = lotsOf(world, 1105n);
    const { smallest, largest } = world.release.ruler;
    const visitor = new Visitor(new Host(pages), release);
    visitor.untilSettled();
    // Everything that was asked for, with the number of its action. What was done last of it is what the view holds.
    const widths = [{ number: 0, width: visitor.view.width }];
    const dates = [{ number: 0, date: visitor.view.date }];
    const isDone = ({ number }: { number: number }) => !visitor.isWaiting(number);
    let atOnce = 0;
    for (let at = 0; at < 1_000; at += 1) {
      for (let more = 0; more < 10; more += 1) {
        const kind = lots.whole(0, 4);
        if (kind === 0) {
          // It stays on the ruler, where a zoom would stop.
          const before = widths.at(-1)?.width ?? 1;
          const zoom = (smallest * (largest / smallest) ** lots.share()) / before;
          widths.push({ number: visitor.act({ zoom }), width: before * zoom });
        } else if (kind === 1) {
          const date = lots.date(lots.thing());
          dates.push({ number: visitor.act({ date }), date });
        } else if (kind === 2) visitor.act({ turn: [lots.between(-0.5, 0.5), lots.between(-0.5, 0.5)] });
        else visitor.act({ choose: lots.thing() });
      }
      visitor.goOn(17);
      const [{ width } = {}, { date } = {}] = [widths.findLast(isDone), dates.findLast(isDone)];
      expect(visitor.view).toMatchObject({ width, date });
      if (width === widths.at(-1)?.width && date === dates.at(-1)?.date) atOnce += 1;
    }
    // A move waits only where a page says what becomes of the chosen thing, and that page is not here yet.
    expect(atOnce).toBeGreaterThan(500);
    // What was chosen while another choice still waited is refused, and nothing else is.
    expect(visitor.refused.filter(({ refused }) => !('choose' in refused))).toEqual([]);
    expect(visitor.untilSettled()).toBeLessThan(2_000);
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
    expect(other.untilSettled()).toBeLessThan(100);
    expect(other.view).toEqual(visitor.view);
    expect(other.parts.plan).toEqual(visitor.parts.plan);
    // The root speaks of the first thing, so nobody asked for the page of that before. A link asks beside the root.
    expect(host.asked.filter(({ key }) => key !== thingPage(firstView.chosen))).toEqual([]);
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
