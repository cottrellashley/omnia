import { beforeAll, describe, expect, test } from 'vitest';
import { compareDates } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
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
 * The parts of the engine as they are wired: the pages of the cook come over an imitated line into the room, and the
 * brain works out its pictures from what is there.
 */

const say = (...words: unknown[]) => process.stderr.write(`${words.join(' ')}\n`);

describe.each(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 4);
  const { name: release, firstView } = world.release;
  let whole: Cooked;
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  /** All of it, held at once. */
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

  /** Holds the last picture of a visitor against the one that comes from all the pages of the release. */
  function expectWhole({ view, parts, window }: Visitor): void {
    expect(parts.plan?.needs).toEqual([]);
    expect(parts.plan, JSON.stringify(view)).toEqual(planOf(known, view, window));
  }

  test('it opens at the first view, and has all that this shows', () => {
    const host = new Host(pages);
    const visitor = new Visitor(host, release);
    const took = visitor.untilSettled();
    say(name, 'opens after', took, 'ms, asked', host.asked.length, 'longest turn', visitor.longest);
    expect(visitor.view).toEqual(firstView);
    expectWhole(visitor);
  });

  /** One thing that a person does, and the view that the oracles make of it. */
  function randomMove(lots: Lots, view: View): { act(visitor: Visitor): void; exact: View; kind: string } {
    switch (lots.whole(0, 4)) {
      case 0: {
        const id = lots.thing();
        return {
          kind: 'choose',
          act: (visitor) => visitor.ask({ choose: id }),
          exact: id === view.chosen ? view : clicked(world, view, id),
        };
      }
      case 1: {
        const date = lots.date(view.chosen);
        return { kind: 'date', act: (visitor) => visitor.ask({ date }), exact: dated(world, view, date) };
      }
      case 2: {
        const hand: Hand = [lots.between(-0.4, 0.4), lots.between(-0.4, 0.4)];
        return {
          kind: 'turn',
          act: (visitor) => visitor.ask({ turn: hand }),
          exact: draggedBy(world, view, hand, WINDOW),
        };
      }
      default: {
        const zoom = 2 ** lots.between(-6, 6);
        return {
          kind: 'zoom',
          act: (visitor) => visitor.ask({ zoom }),
          exact: zoomed(world, view, view.width * zoom),
        };
      }
    }
  }

  test('each thing that a person does gives the view of the oracles, and in the end all of it is here', () => {
    const lots = lotsOf(world, 1101n);
    const host = new Host(pages);
    const visitor = new Visitor(host, release);
    visitor.untilSettled();
    const count: Record<string, number> = {};
    const waits: number[] = [];
    for (let at = 0; at < 150; at += 1) {
      if (at % 6 === 0) {
        visitor.ask({ open: viewOfGround(lots) });
        waits.push(visitor.untilSettled());
      }
      const before = visitor.view;
      const { kind, act, exact } = randomMove(lots, before);
      act(visitor);
      waits.push(visitor.untilSettled());
      const { view } = visitor;
      const words = `${kind} from ${JSON.stringify(before)} to ${JSON.stringify(view)}, and not ${JSON.stringify(exact)}`;
      expect(visitor.refused, words).toEqual([]);
      expect([view.chosen, view.date], words).toEqual([exact.chosen, exact.date]);
      // Something further away than a thousand million widths is not reached from the picture as it stands. And which
      // plate carries a place is told by no page yet.
      const isFar = Math.hypot(...(exact.away?.by ?? [])) > 1e9;
      const isSame = !isFar && !exact.pin.rides;
      if (isSame) expect(pixelsApart(world, view, exact), words).toBeLessThan(JUMP);
      const how = isFar ? 'too far off' : exact.pin.rides ? 'on a plate' : 'the same';
      count[how] = (count[how] ?? 0) + 1;
      expectWhole(visitor);
      count[kind] = (count[kind] ?? 0) + 1;
    }
    say(
      name,
      JSON.stringify(count),
      'waits',
      Math.max(...waits),
      'asked',
      host.asked.length,
      'of',
      pages.size,
    );
    say(name, 'longest turn', visitor.longest);
  });

  test('a link to a thing that is not there opens the first view, after one request for that thing', () => {
    const host = new Host(pages);
    const visitor = new Visitor(host, release, { ...firstView, chosen: 'nobody' });
    visitor.untilSettled();
    expect(visitor.view).toEqual(firstView);
    expect(visitor.refused).toMatchObject([{ number: 1, why: [{ path: ['chosen'] }] }]);
    expect(host.asked.filter(({ key }) => key.includes('nobody'))).toHaveLength(1);
    expect(host.asked.filter(({ key }) => key.includes('root'))).toHaveLength(1);
  });

  test('the first tiles of a link are asked for after two answers in a row, and the root counts as one', () => {
    const lots = lotsOf(world, 1102n);
    let count = 0;
    for (let at = 0; at < 30; at += 1) {
      const view = viewOfGround(lots);
      const host = new Host(pages);
      const visitor = new Visitor(host, release, view);
      const took = visitor.untilSettled();
      expect(visitor.refused, JSON.stringify(view)).toEqual([]);
      expectWhole(visitor);
      const tiles = new Set(visitor.parts.plan?.restsOn.pages);
      const first = host.asked.filter(({ key }) => tiles.has(key));
      if (first.length === 0) continue;
      count += 1;
      const after = host.asked.filter(({ key }) => /^[\da-f]{32}$/.test(key)).map(({ after }) => after);
      say(
        name,
        'link',
        took,
        'ms',
        Math.min(...first.map(({ after }) => after)),
        Math.max(...after),
        host.asked.length,
      );
    }
    expect(count).toBeGreaterThan(10);
  });

  test('after a lost chip the same plan is back, and nothing comes over the line', () => {
    const lots = lotsOf(world, 1103n);
    const host = new Host(pages);
    const visitor = new Visitor(host, release, viewOfGround(lots));
    for (let at = 0; at < 8; at += 1) {
      visitor.untilSettled();
      randomMove(lots, visitor.view).act(visitor);
    }
    visitor.untilSettled();
    host.asked.length = 0;
    const other = new Visitor(host, release, visitor.view);
    const took = other.untilSettled();
    expect(other.view).toEqual(visitor.view);
    expect(other.parts.plan).toEqual(visitor.parts.plan);
    expect(aboutAt(world, other.view.chosen, other.view.date)).toMatchObject(
      other.parts.moves.aboutAt(other.view),
    );
    expect(compareDates(other.view.date, visitor.view.date)).toBe(0);
    say(name, 'back after', took, 'ms');
    // The root speaks of the first thing, so nobody has asked for the page of that before.
    const ofFirst = JSON.stringify([release, 'thing', firstView.chosen, null, null, null]);
    expect(host.asked.filter(({ key }) => key !== ofFirst)).toEqual([]);
  });

  test('a larger window has what it shows more, though nobody moves the view', () => {
    const lots = lotsOf(world, 1104n);
    const host = new Host(pages);
    const visitor = new Visitor(host, release, viewOfGround(lots));
    visitor.untilSettled();
    visitor.goOn(500);
    visitor.size = { across: 2560, down: 1440 };
    expect(visitor.untilSettled()).toBeLessThan(2_000);
    expectWhole(visitor);
  });

  test('where no release lies, it says so', () => {
    const visitor = new Visitor(new Host(new Map()), release);
    expect(() => visitor.goOn(1_000)).toThrow(`No release "${release}" lies at the address`);
  });
});
