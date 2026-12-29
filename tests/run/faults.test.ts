import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import type { PageAddress } from '../../contract/pages.ts';
import { addSpan, spanOf } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import type { Action } from '../../engine/act/actions.ts';
import type { Shown } from '../../engine/act/notices.ts';
import { AT_REST, nextPages } from '../../engine/brain/ahead.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { keyOf } from '../../engine/load/fetching.ts';
import type { Known } from '../../engine/plan/known.ts';
import { isSettled, type Plan } from '../../engine/plan/plan.ts';
import { PLACES, type Places } from '../../engine/run/held.ts';
import type { Wired } from '../../engine/run/wire.ts';
import { knownFrom } from '../brain/cooked.ts';
import { type Lots, lotsOf, WINDOW } from '../brain/views.ts';
import { coarser, cooked, smallWorld } from '../cook/cooked.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { type Partly, partlyOf } from './partly.ts';
import { Visitor } from './visitor.ts';

/*
 * The engine as it is wired, while things go wrong: with its line, with the answers, and with a room that is too small.
 *
 * Whatever happens, each plan has to be the one that follows from the pages that are held, by all that is known of the
 * release, and from which of them came late. So nothing in it is from another date or another release, and nothing is drawn
 * from a page that is not here.
 */

afterEach(() => vi.unstubAllGlobals());

/** So little room that a picture of the ground wants more than there is. */
const NARROW: Places = {
  tiles: 24,
  pictures: 8,
  outsides: 6,
  heights: 8,
  stays: 6,
  specimens: 3,
  catalogues: 1,
  directory: 2 * 2 ** 20,
};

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
        // While time slows down, a picture is drawn at the speed that time has in it.
        const pace = spanOf(BigInt(Math.round(plan.pace * 1e9)));
        expectTrue({ plan, held }, { ...notice.view, pace }, visitor, places);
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
      { ...partly((key) => held.has(key)), late: held.known?.late ?? new Map() },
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
      expect(plans.slice(-shown.length).map(isSettled)).toEqual(words.map((word) => word === 'yes'));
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
      if (need !== 'breath' && 'tile' in need) found.add(need.tile);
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

  test('where the host says once that a page is not there, the picture is coarse until that page has come', () => {
    const lots = lotsOf(world, 1206n);
    const views = Array.from({ length: 4 }, () => viewOfGround(lots));
    expect(eachMissingOnce({ release, pages, whole }, views).missing).toBeGreaterThan(20);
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

describe('a small world whose map has pages of the directory at four levels', { timeout: 60_000 }, () => {
  const world = smallWorld();
  const { name: release, firstView } = world.release;
  // From the whole globe down to the island, at once.
  const views = [firstView, { ...firstView, width: 1e5 }];
  let released: Released;
  beforeAll(async () => {
    const all = await cooked(world);
    const [pages, whole] = await Promise.all([pagesOn(all.shelf), knownFrom(all)]);
    released = { release, pages, whole };
  }, 60_000);

  test.for([
    { when: 'as the others come', late: 0 },
    { when: 'before the page comes that names it', late: 500 },
  ])(
    'where the host says once that a page is not there, $when, the picture is coarse until it has come',
    ({ late }) => {
      const { missing, takenAtFirst } = eachMissingOnce(released, views, late);
      expect(missing).toBeGreaterThan(20);
      if (late > 0) expect(takenAtFirst).toBeGreaterThan(2);
    },
  );
});

/** The pages of a release, and what is known by all of them. */
interface Released {
  readonly release: string;
  readonly pages: Awaited<ReturnType<typeof pagesOn>>;
  readonly whole: Known;
}

/**
 * Somebody goes from view to view, once for each page that this asks for. The host says once that it does not have that
 * page, and then it is sound again. All other answers are late by so many ms. A picture may be told as settled only where
 * it is the true one, and each has to come to that.
 */
function eachMissingOnce(released: Released, views: readonly View[], late = 0) {
  const { release, pages, whole } = released;
  const count = { missing: 0, takenAtFirst: 0 };
  const sound = new Host(pages);
  const untilTrue = (host: Host, words: string, each: (visitor: Visitor) => void = () => {}) => {
    const visitor: Visitor = new Visitor(host, release, {
      sees({ view, settled }, { plan }) {
        if (settled !== 'yes') return;
        const truth = planOf(whole, view, visitor.window);
        if (JSON.stringify(plan) !== JSON.stringify(truth)) expect(plan, words).toEqual(truth);
      },
    });
    for (const view of views) {
      visitor.act({ open: view });
      const from = host.now;
      do {
        visitor.goOn(1);
        each(visitor);
        if (host.now - from > 10_000)
          throw new Error(`After ten seconds the picture is still coarse: ${words}`);
      } while (visitor.shown?.settled !== 'yes' || visitor.waiting > 0);
    }
    return visitor;
  };
  untilTrue(sound, 'nothing is missing');
  for (const key of new Set(sound.asked.map(({ key }) => key))) {
    if (isUnsaid(released, key)) continue;
    const host = new Host(pages);
    let [isTold, isTaken] = [false, false];
    host.lateOf = (asked) => (asked === key ? 0 : late);
    host.faultOf = (asked) => {
      if (asked !== key || isTold) return undefined;
      isTold = true;
      return 'not there';
    };
    const times = () => host.asked.filter((asked) => asked.key === key).length;
    const { refused } = untilTrue(host, key, ({ parts }) => {
      isTaken ||= isTold && parts.held.has(key) && times() === 1;
    });
    // What a link names, and no page that is held, is not in the release, for all that anybody can tell.
    if (!key.includes('"thing"')) expect(refused, key).toEqual([]);
    if (isTold) count.missing += 1;
    if (isTaken && times() > 1) count.takenAtFirst += 1;
  }
  return count;
}

/** Whether no other page says of one that it is there: the root, and what stands in a tile of the coarsest level. */
function isUnsaid({ whole }: Released, key: string): boolean {
  if (!key.startsWith('[')) return false;
  const [, holds, of, part, tile] = JSON.parse(key) as [
    string,
    PageAddress['holds'],
    string,
    string,
    number[],
  ];
  const lives = whole.outside(of)?.lives?.find(({ plate }) => plate === part);
  return holds === 'root' || (holds === 'lives' && tile[1] === lives?.coarsest);
}
