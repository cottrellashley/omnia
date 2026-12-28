import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { addSpan } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { AT_REST, nextPages } from '../../engine/brain/ahead.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import { PLACES, type Places } from '../../engine/run/held.ts';
import type { Wired } from '../../engine/run/wire.ts';
import { knownFrom } from '../brain/cooked.ts';
import { type Lots, lotsOf, WINDOW } from '../brain/views.ts';
import { coarser, cooked } from '../cook/cooked.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { type Partly, partlyOf } from './partly.ts';
import { Visitor } from './visitor.ts';

/*
 * The engine as it is wired, while things go wrong: with its line, with the answers, and with a room that is too small.
 *
 * Whatever happens, each plan has to be the one that follows from the pages that are held, by all that is known of the
 * release. So nothing in it is from another date or another release, and nothing is drawn from a page that is not here.
 */

afterEach(() => vi.unstubAllGlobals());

/** So little room that a picture of the ground wants more than there is. */
const NARROW: Places = { tiles: 24, outsides: 6, stays: 6, directory: 2 * 2 ** 20 };

interface Fault {
  readonly name: string;
  readonly places?: Places;
  /** Switches the fault on, or changes it, before a picture. */
  readonly each?: (host: Host, lots: Lots) => void;
}

/** The line becomes one thing or the other now and then, and sound again after a while. */
function nowAndThen(fault: 'cut' | 'silent'): NonNullable<Fault['each']> {
  return (host, lots) => {
    if (host.line === 'sound' ? lots.isSo(100) : lots.isSo(60)) {
      host.line = host.line === 'sound' ? fault : 'sound';
    }
  };
}

/** Of the pages of content, those by whose name it falls on one in four. Those of the directory are never among them. */
const isUnlucky = (key: string) => !key.startsWith('[') && Number.parseInt(key.slice(0, 2), 16) % 4 === 0;

const FAULTS: readonly Fault[] = [
  { name: 'nothing goes wrong' },
  { name: 'the line is cut now and then', each: nowAndThen('cut') },
  { name: 'the line falls silent now and then', each: nowAndThen('silent') },
  {
    name: 'the answers come late, and in any order',
    each: (host, lots) => {
      host.lateOf = () => lots.whole(0, 1_500);
    },
  },
  {
    name: 'every third answer is wrong',
    each: (host, lots) => {
      host.faultOf = () => (lots.isSo(3) ? 'wrong' : undefined);
    },
  },
  {
    name: 'a quarter of the content is always wrong',
    each: (host) => {
      host.faultOf = (key) => (isUnlucky(key) ? 'wrong' : undefined);
    },
  },
  {
    name: 'the host does not have a quarter of the content',
    each: (host) => {
      host.faultOf = (key) => (isUnlucky(key) ? 'not there' : undefined);
    },
  },
  { name: 'the room is too small', places: NARROW },
  {
    name: 'the room is too small, and the line is cut now and then',
    places: NARROW,
    each: nowAndThen('cut'),
  },
];

describe.each(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = coarser(tinyWorld(name), 4);
  const { name: release, firstView } = world.release;
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  /** What is known by all pages of the release, and by some of them. */
  let whole: Known;
  let partly: Partly;
  beforeAll(async () => {
    const all = await cooked(world);
    [pages, whole] = await Promise.all([pagesOn(all.shelf), knownFrom(all)]);
    partly = partlyOf(world, whole);
  }, 60_000);

  function viewOfGround(lots: Lots): View {
    const view = lots.viewOfGround();
    return { ...view, layers: view.layers.filter((layer) => world.release.layers.includes(layer)) };
  }

  /** Something that a person does. */
  function randomAction(lots: Lots, view: View): Action {
    const kind = lots.whole(0, 20);
    if (kind < 3) return { open: viewOfGround(lots) };
    if (kind === 3) return { choose: lots.thing() };
    if (kind < 7) return { date: lots.date(view.chosen) };
    if (kind < 13) return { turn: [lots.between(-0.1, 0.1), lots.between(-0.1, 0.1)] };
    return { zoom: 2 ** lots.between(-0.5, 0.5) };
  }

  interface Watched {
    readonly visitor: Visitor;
    readonly shown: Shown[];
    readonly plans: Plan[];
  }

  /** Somebody who visits the release, and each of whose pictures is held against the pages that are here. */
  function watched(host: Host, { first, places = PLACES }: { first?: View; places?: Places } = {}): Watched {
    const [shown, plans]: [Shown[], Plan[]] = [[], []];
    const visitor: Visitor = new Visitor(host, release, {
      places,
      ...(first && { first }),
      sees(notice, { plan, held }) {
        if (!plan) throw new Error('A picture was shown without a plan.');
        // Nothing that the last picture drew has gone before this one stood.
        const gone = plans.at(-1)?.restsOn.pages.filter((page) => !held.has(page)) ?? [];
        expect(gone).toEqual([]);
        expectTrue({ plan, held }, notice.view, visitor, places);
        plans.push(plan);
        shown.push(notice);
      },
    });
    return { visitor, shown, plans };
  }

  function expectTrue(
    { plan, held }: Pick<Wired, 'plan' | 'held'>,
    view: View,
    { window }: Visitor,
    places: Places,
  ): void {
    const own = planOf(
      partly((key) => held.has(key)),
      view,
      window,
    );
    if (JSON.stringify(plan) !== JSON.stringify(own)) expect(plan, JSON.stringify(view)).toEqual(own);
    const { tiles, outsides, directory } = held.count;
    const isInRoom = tiles <= places.tiles && outsides <= places.outsides && directory <= places.directory;
    expect(isInRoom, JSON.stringify(held.count)).toBe(true);
  }

  test.for(FAULTS)('while $name, each plan is true to what is held, and nobody waits', ({ places, each }) => {
    const lots = lotsOf(world, 1201n);
    const host = new Host(pages);
    const { visitor, shown } = watched(host, { ...(places && { places }) });
    visitor.untilSettled();
    let fullest = 0;
    for (let at = 0; at < 200; at += 1) {
      const action = randomAction(lots, visitor.view);
      const { waiting, view } = visitor;
      const page = keyOf({ address: { release, holds: 'thing', of: view.chosen } });
      const isKnown = view.chosen === firstView.chosen || visitor.parts.held.has(page);
      visitor.act(action);
      visitor.goOn(17, () => each?.(host, lots));
      // Only what needs a page of the directory waits for it. No move does once the page of the chosen thing is here.
      const isMove = !('open' in action || 'choose' in action);
      if (isMove && isKnown) expect(visitor.waiting).toBeLessThanOrEqual(waiting);
      visitor.goOn(lots.whole(0, 200), () => each?.(host, lots));
      fullest = Math.max(fullest, visitor.parts.held.count.tiles);
    }
    expect(shown.length).toBeGreaterThan(200);
    if (each) expect(host.wentWrong).toBeGreaterThan(10);
    if (places) expect(fullest).toBe(places.tiles);
    // Once nothing goes wrong any more, all of the picture comes.
    [host.line, host.faultOf, host.lateOf] = ['sound', () => undefined, () => 0];
    if (places) return;
    expect(visitor.untilSettled()).toBeLessThan(35_000);
    expect(visitor.parts.plan).toEqual(planOf(whole, visitor.view, visitor.window));
  });

  test('while the line is cut for 2 s during a zoom and a run of the date, each picture has its plan, and says that it is coarse', () => {
    const lots = lotsOf(world, 1202n);
    let coarse = 0;
    for (let at = 0; at < 10; at += 1) {
      const host = new Host(pages);
      const { away: _a, kept: _k, ...first } = { ...viewOfGround(lots), width: 3e10 };
      const { visitor, shown, plans } = watched(host, { first });
      visitor.untilSettled();
      visitor.goOn(1_000);
      shown.length = 0;
      host.line = 'cut';
      const { date } = visitor.view;
      // In 2 s the picture goes in by four powers of ten, and the date comes a thousand years on.
      visitor.goOn(2_000, () => {
        visitor.act({ zoom: 10 ** (-4 / 120) });
        visitor.act({ date: addSpan(date, { days: 3_000 * shown.length, nanoseconds: 0 }) });
      });
      expect(shown.length).toBeGreaterThan(118);
      expect(visitor.waiting).toBe(0);
      const words = shown.map(({ settled }) => settled);
      expect(words).not.toContain('not here yet');
      expect(
        plans.slice(-shown.length).every(({ needs }, at) => needs.length > 0 === (words[at] !== 'yes')),
      ).toBe(true);
      if (words.at(-1) === 'still coarse') coarse += 1;
      host.line = 'sound';
      expect(visitor.untilSettled()).toBeLessThan(3_000);
    }
    expect(coarse).toBeGreaterThan(5);
  });

  test('over a dead line a choice waits, and all else is done at once', () => {
    const date = addSpan(world.release.start, { days: 1, nanoseconds: 0 });
    const others: Action[] = [
      { date },
      { zoom: 0.5 },
      { turn: [0.1, 0] },
      { pace: { days: 1, nanoseconds: 0 } },
    ];
    let waited = 0;
    for (const { id } of world.things) {
      const host = new Host(pages);
      const { visitor, shown } = watched(host);
      visitor.untilSettled();
      visitor.goOn(1_000);
      expect(visitor.lines).toEqual([{ line: 'sound' }]);
      host.line = 'cut';
      const choice = visitor.act({ choose: id });
      visitor.goOn(1_500);
      if (!visitor.isWaiting(choice)) continue;
      waited += 1;
      shown.length = 0;
      const { chosen } = visitor.view;
      others.push(others.shift() as Action);
      for (const action of others) {
        const number = visitor.act(action);
        visitor.goOn(40);
        expect(visitor.isWaiting(number), JSON.stringify(action)).toBe(false);
      }
      // Nor does a link to it take away the picture that stands. And after a breakdown of the chip that is back.
      visitor.act({ pace: STILL });
      visitor.act({ open: { ...firstView, angles: { stars: [0, 0] }, chosen: id, date } });
      visitor.goOn(5_000);
      expect(visitor.waiting).toBe(1);
      expect(shown.every(({ view, settled }) => view.chosen === chosen && settled !== 'not here yet')).toBe(
        true,
      );
      expect(visitor.lines.at(-1)).toEqual({ line: 'dead', why: 'The line is cut.' });
      const { view } = visitor;
      const { visitor: again } = watched(host, { first: view });
      again.goOn(500);
      expect(again.shown).toMatchObject({ view, settled: visitor.shown?.settled });
      host.line = 'sound';
    }
    expect(waited).toBeGreaterThan(1);
  });

  test('in a room that holds one picture and no more, what was on its way for the view before drives nothing out', () => {
    const lots = lotsOf(world, 1203n);
    const views = Array.from({ length: 40 }, () => viewOfGround(lots));
    // The coarser tiles that stand in for a picture until it is here take places too. They come first of all.
    const tiles = Math.max(...views.map((view) => tilesUntilPause(view).size));
    let late = 0;
    for (const [at, first] of views.entries()) {
      const view = views[(at + 1) % views.length] as View;
      const host = new Host(pages);
      const { visitor } = watched(host, { first, places: { ...PLACES, tiles } });
      // It goes elsewhere while the pages of the first picture are on their way.
      visitor.goOn(200);
      if (host.underWay > 0) late += 1;
      visitor.act({ open: view });
      expect(visitor.untilSettled(), JSON.stringify(view)).toBeLessThan(2_000);
      expect(visitor.parts.plan).toEqual(planOf(whole, view, visitor.window));
    }
    expect(late).toBeGreaterThan(20);
  });

  /** The tiles that the first part of the order asks for: those of the picture, and what stands in for them. */
  function tilesUntilPause(view: View): Set<string> {
    const found = new Set<string>();
    for (const need of nextPages(whole, view, WINDOW, { going: AT_REST, wait: 0 }, () => false)) {
      if (need === 'pause') break;
      if ('tile' in need) found.add(need.tile);
    }
    return found;
  }

  test('an answer that is not what it has to be changes nothing, and what is right is asked for again', () => {
    const lots = lotsOf(world, 1204n);
    let wrong = 0;
    for (let at = 0; at < 40; at += 1) {
      const host = new Host(pages);
      const { visitor, plans, shown } = watched(host, { first: viewOfGround(lots) });
      visitor.untilSettled();
      visitor.goOn(500);
      host.faultOf = () => 'wrong';
      visitor.act({ zoom: 2 ** lots.between(-3, 3) });
      visitor.goOn(17);
      const [plan, since, asked] = [plans.at(-1), shown.length, host.asked.length];
      visitor.goOn(1_000);
      // Nothing came of any answer, so nothing had to be drawn anew.
      expect(shown.length).toBe(since);
      expect(visitor.parts.plan).toBe(plan);
      wrong += host.asked.length - asked;
      host.faultOf = () => undefined;
      expect(visitor.untilSettled()).toBeLessThan(5_000);
    }
    expect(wrong).toBeGreaterThan(10);
  });

  test.for(['cut', 'silent', 'wrong', 'late'] as const)(
    'a link to a thing that is there opens in the end, though at first the line is %s',
    (fault) => {
      const lots = lotsOf(world, 1205n);
      const host = new Host(pages);
      if (fault === 'cut' || fault === 'silent') host.line = fault;
      if (fault === 'wrong') host.faultOf = () => 'wrong';
      if (fault === 'late') host.lateOf = () => 5_000;
      const first = viewOfGround(lots);
      const { visitor, shown } = watched(host, { first });
      visitor.goOn(4_000);
      expect(shown).toEqual([]);
      expect(visitor.refused).toEqual([]);
      [host.line, host.faultOf, host.lateOf] = ['sound', () => undefined, () => 0];
      expect(visitor.untilSettled()).toBeLessThan(20_000);
      expect(visitor.refused).toEqual([]);
      expect(visitor.view).toEqual(first);
    },
  );
});
