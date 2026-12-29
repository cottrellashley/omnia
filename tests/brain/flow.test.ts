import { describe, expect, test } from 'vitest';
import type { Id } from '../../contract/names.ts';
import { compareDates, type ExactDate, rightBefore, spanBetween } from '../../contract/time/dates.ts';
import type { Flow } from '../../contract/time/flow.ts';
import { type ByFlow, isStill, STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { flowIn, flownTo, lineOfTime, paceOf } from '../../engine/brain/flow.ts';
import { planOf } from '../../engine/brain/plan.ts';
import { runTo } from '../../engine/brain/time.ts';
import { flowed, flowOver, paceOn, whoseFlow } from '../oracles/flow.ts';
import { instantsOf } from '../oracles/moves.ts';
import { dateInFinest, FINEST, inFinest } from '../oracles/time.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { answered, blockOf, dateTo, knownIn, made, NOTHING_HELD, wayTo } from './known.ts';
import { type Lots, lotsOf, WINDOW } from './views.ts';

/*
 * How fast time runs while nobody has set a pace, by decision note D-0027. The slow answers come from the recipes alone,
 * and stand in `tests/oracles/flow.ts`. The sums of one flow by itself are tested in `tests/contract/time/flow.test.ts`.
 */

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { start, present } = world.release;
  const flowing = world.things.filter(({ flow }) => flow);
  const changes = instantsOf(world);

  /** Any view, often close to something that has a flow, or to what lies in that. */
  function anyView(lots: Lots, pace: ByFlow = 'flow'): View {
    const near = () => {
      const { id } = lots.oneOf(flowing);
      return lots.oneOf(world.things.filter((thing) => wayTo(world, thing.id).includes(id))).id;
    };
    return { ...lots.oneOf([lots.view, lots.viewInto, () => lots.viewOf(near())])(), pace };
  }

  /** The same view at another date. */
  const at = (view: View, date: ExactDate): View => ({ ...view, date });

  /** Holds a flow against the slow one. */
  function expectSame(flow: Flow | undefined, slow: Flow, words: string): void {
    expect(
      flow?.map(({ date }) => date),
      words,
    ).toEqual(slow.map(({ date }) => date));
    for (const [step, { pace }] of slow.entries()) {
      expect(isAsFast(inFinest((flow as Flow)[step]?.pace ?? STILL), inFinest(pace)), words).toBe(true);
    }
  }

  /**
   * Whether two paces are the same. From close by, both come out of logarithms, which may be rounded in two ways, and then
   * out of whole nanoseconds.
   */
  function isAsFast(pace: bigint, meant: bigint): boolean {
    const off = pace < meant ? meant - pace : pace - meant;
    return off === 0n || (pace > 1000n * FINEST && off <= FINEST + pace / 10n ** 12n);
  }

  /** How fast the date of a view runs by the recipes, in the finest steps of time for each second of watching. */
  const paceBy = (view: View) => paceOn(flowOver(world, view), view.date);

  /**
   * How far a date lies from the one that is meant, in seconds of watching. Where the flow changes, the faster one counts.
   * A date that runs by a thousandth of a second and more in each second is held to the nanosecond, so nothing is said of a
   * slip as small as that. A slower one is held to its 15th digit.
   */
  function slip(view: View, date: ExactDate, meant: ExactDate): number {
    const paces = [date, meant].flatMap((date) => {
      const before = compareDates(date, start) > 0 ? rightBefore(date) : date;
      return [date, before].map((date) => Number(paceBy(at(view, date))));
    });
    const apart = Math.abs(Number(inFinest(date) - inFinest(meant)));
    const fastest = Math.max(...paces);
    return Math.max(0, apart - grainAt(fastest)) / fastest;
  }

  /** What a date is held to where it runs at some pace, both in the finest steps. */
  const grainAt = (pace: number) => (pace > 1e5 * Number(FINEST) ? Number(FINEST) : 0);

  test('the flow that counts is the one that the recipes give to the narrowest thing that the picture goes into', () => {
    const lots = lotsOf(world, 281n);
    const count = new Map<Id | 'none' | 'from close by', number>();
    for (let round = 0; round < 6000; round += 1) {
      const view = anyView(lots);
      const flow = flowOver(world, view);
      expectSame(flowIn(known, view), flow, JSON.stringify(view));
      const owner = whoseFlow(world, view);
      const whose = owner?.id ?? 'none';
      count.set(whose, (count.get(whose) ?? 0) + 1);
      if (owner?.flow?.some(({ close }) => close && view.width < 2 * close.within)) {
        count.set('from close by', (count.get('from close by') ?? 0) + 1);
      }
      // The line of time goes over the whole life of its thing, as far as the release does.
      const { start: born, end: gone } = owner?.life ?? {};
      const of = owner?.id ?? (world.things.find(({ parent }) => parent === undefined)?.id as Id);
      expect(lineOfTime(known, view)).toEqual({
        of,
        within: wayTo(world, of).slice(0, -1),
        from: born && compareDates(born.date, start) > 0 ? born.date : start,
        to: gone && compareDates(gone.date, present) < 0 ? gone.date : present,
        flow: owner?.flow ?? flow,
      });
    }
    // Whatever a recipe gives counts for something. Only where the root has no flow does a view ever come to none.
    const hasRoot = flowing.some(({ parent }) => parent === undefined);
    for (const { id } of flowing) expect(count.get(id) ?? 0, id).toBeGreaterThan(50);
    if (name === 'one') expect(count.get('from close by')).toBeGreaterThan(200);
    if (hasRoot) expect(count.get('none')).toBeUndefined();
    else expect(count.get('none')).toBeGreaterThan(50);
  });

  test('a run by the flow comes to the date that the slow way comes to, on and back', () => {
    const lots = lotsOf(world, 282n);
    const count = { on: 0, back: 0, 'into another flow': 0, over: 0 };
    for (let round = 0; round < 500; round += 1) {
      const view = anyView(lots);
      const seconds = lots.oneOf([1, -1]) * 10 ** lots.between(-1.5, 1.3);
      const [date, meant] = [flownTo(known, view, seconds), flowed(world, view, seconds, changes)];
      const words = `${JSON.stringify(view)} for ${seconds} seconds`;
      expect(slip(view, date, meant), words).toBeLessThan(1e-3);
      count[seconds > 0 ? 'on' : 'back'] += 1;
      if (whoseFlow(world, at(view, date)) !== whoseFlow(world, view)) count['into another flow'] += 1;
      if ([start, present].some((end) => compareDates(date, end) === 0)) count.over += 1;
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(10);
  });

  test('a run comes to the same date picture by picture as in one long step', () => {
    const lots = lotsOf(world, 283n);
    const count = { over: 0 };
    for (let round = 0; round < 400; round += 1) {
      const pace = lots.oneOf(['flow', 'flow back'] as const);
      const view = anyView(lots, pace);
      const aSecond = lots.oneOf([24, 60, 120]);
      const pictures = lots.whole(1, 200);
      const run = (now: View, from: ExactDate, pictures: number) => {
        return isStill(now.pace)
          ? now
          : answered(known, world, made(runTo(known, now, { from, pictures, aSecond })));
      };
      let [now, single] = [view, view];
      for (let picture = 1; picture <= pictures; picture += 1) {
        [now, single] = [run(now, view.date, picture), run(single, single.date, 1)];
      }
      const words = `${JSON.stringify(view)} for ${pictures} pictures, ${aSecond} a second`;
      expect(now, words).toEqual(run(view, view.date, pictures));
      expect({ ...now, pace }, words).toEqual(dateTo(known, world, view, now.date));
      if (isStill(now.pace)) count.over += 1;
      expect(slip(view, single.date, now.date), words).toBeLessThan(1e-6);
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(20);
  });

  test('a run on and as long back ends where it began, over whatever starts or ends on the way', () => {
    const lots = lotsOf(world, 284n);
    const count = { over: 0, 'over the start or the end of something': 0, 'into another flow': 0 };
    for (let round = 0; round < 2000; round += 1) {
      const view = anyView(lots);
      const seconds = lots.oneOf([1, -1]) * 10 ** lots.between(-1.5, 1.6);
      const there = at(view, flownTo(known, view, seconds));
      if ([start, present].some((end) => compareDates(there.date, end) === 0)) {
        count.over += 1;
        continue;
      }
      const words = `${JSON.stringify(view)} for ${seconds} seconds to ${JSON.stringify(there.date)}`;
      // Where so little time passes in a second that a nanosecond of it counts, the way back begins that far beside.
      const grain = [there, view].reduce((sum, view) => {
        const pace = Number(paceBy(view));
        return sum + grainAt(pace) / pace;
      }, 0);
      expect(slip(view, flownTo(known, there, -seconds), view.date), words).toBeLessThan(1e-6 + 2 * grain);
      const [first, last] = [view.date, there.date].map(inFinest).toSorted((a, b) => (a < b ? -1 : 1));
      if (changes.some((change) => change > (first ?? 0n) && change <= (last ?? 0n))) {
        count['over the start or the end of something'] += 1;
      }
      if (whoseFlow(world, there) !== whoseFlow(world, view)) count['into another flow'] += 1;
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(50);
  });

  test('a run never goes backward and never past an instant too soon, however close it comes to one', () => {
    const lots = lotsOf(world, 285n);
    let count = 0;
    for (let round = 0; round < 3000; round += 1) {
      const view = anyView(lots);
      const isBack = lots.isSo();
      const way = isBack ? -1 : 1;
      const end = isBack ? start : present;
      // The instants of a run are found by halving, down to two moments that no number lies between.
      const long = 10 ** lots.between(-1, 1.5);
      const last = flownTo(known, view, way * long);
      const met = changes.map(dateInFinest).filter((change) => {
        return way * compareDates(change, view.date) > 0 && way * compareDates(change, last) < 0;
      });
      for (const change of met.slice(0, 3)) {
        let [early, late] = [0, long];
        for (let halving = 0; halving < 60; halving += 1) {
          const middle = (early + late) / 2;
          if (way * compareDates(flownTo(known, view, way * middle), change) < 0) early = middle;
          else late = middle;
        }
        const times = [-1e-9, -1e-14, 0, 1e-14, 1e-9].flatMap((by) => [early * (1 + by), late * (1 + by)]);
        const dates = times.toSorted((a, b) => a - b).map((time) => flownTo(known, view, way * time));
        for (const [index, date] of dates.slice(1).entries()) {
          const words = `${JSON.stringify(view)} at ${JSON.stringify(change)}`;
          expect(way * compareDates(date, dates[index] ?? end), words).toBeGreaterThanOrEqual(0);
        }
        count += 1;
      }
    }
    expect(count).toBeGreaterThan(500);
  });

  test('a run is over at the present, and on the way back at the start of the release', () => {
    const lots = lotsOf(world, 286n);
    for (let round = 0; round < 300; round += 1) {
      const isBack = lots.isSo();
      const view = anyView(lots, isBack ? 'flow back' : 'flow');
      const end = isBack ? start : present;
      const run = (pictures: number) =>
        made(runTo(known, view, { from: view.date, pictures, aSecond: 60 })).view;
      const words = JSON.stringify(view);
      // No flow of these worlds takes a year of watching from one end of the release to the other.
      const last = run(60 * 86_400 * 365);
      expect([last.date, last.pace], words).toEqual([end, STILL]);
      const now = run(lots.whole(0, 600));
      const isOver = now !== view && compareDates(now.date, end) === 0;
      expect(now.pace, words).toEqual(isOver ? STILL : view.pace);
      // Another run can start there the other way.
      const other = { ...now, date: end, pace: isBack ? 'flow' : 'flow back' } as const;
      const back = made(runTo(known, other, { from: end, pictures: 60, aSecond: 60 })).view;
      expect(back.pace, words).toBe(other.pace);
      expect(compareDates(back.date, end) * (isBack ? 1 : -1), words).toBeGreaterThan(0);
    }
  });

  test('a pace that somebody has set counts instead of the flow, and a plan goes by either in the same way', () => {
    const lots = lotsOf(world, 287n);
    for (let round = 0; round < 300; round += 1) {
      const flowing = lots.isSo() ? { ...lots.viewOfGround(), pace: 'flow' as const } : anyView(lots);
      const set = { days: Math.trunc(10 ** lots.between(0, 11)) * lots.oneOf([1, -1]), nanoseconds: 7 };
      expect(paceOf(known, { ...flowing, pace: set })).toBe(set);
      expect(paceOf(known, { ...flowing, pace: STILL })).toBe(STILL);
      const pace = paceOf(known, flowing);
      expect(isAsFast(inFinest(pace), paceBy(flowing)), JSON.stringify(flowing)).toBe(true);
      const back = paceOf(known, { ...flowing, pace: 'flow back' });
      expect(inFinest(back)).toBe(-inFinest(pace));
      const [one, other] = [flowing, { ...flowing, pace }].map((view) => planOf(known, view, WINDOW));
      expect(one, JSON.stringify(flowing)).toEqual(other);
    }
  });

  test('while no page says what a thing lies in, the date stands still', () => {
    const lots = lotsOf(world, 288n);
    const nothing = knownIn(blockOf(world), NOTHING_HELD);
    let count = 0;
    for (let round = 0; round < 300; round += 1) {
      const view = anyView(lots, lots.oneOf(['flow', 'flow back'] as const));
      if (nothing.thing(view.chosen) || nothing.outside(view.chosen)) continue;
      expect(paceOf(nothing, view)).toEqual(STILL);
      expect(runTo(nothing, view, { from: view.date, pictures: 1, aSecond: 60 })?.view).toBe(view);
      count += 1;
    }
    expect(count).toBeGreaterThan(50);
  });
});

test('right after the start of world one, a second of watching is 10^-36 of a second of the block', () => {
  const world = tinyWorld('one');
  const known = knownIn(blockOf(world));
  const { start } = world.release;
  const lots = lotsOf(world, 289n);
  for (let round = 0; round < 100; round += 1) {
    const view: View = { ...lots.view(), date: start, pace: 'flow' };
    const after = (pictures: number) => {
      const { date } = made(runTo(known, view, { from: start, pictures, aSecond: 60 })).view;
      return Number(inFinest(spanBetween(start, date))) / 1e18;
    };
    // The age grows by the number e in each second. So it is e - 1 of those shares at first.
    for (const seconds of [1 / 60, 1, 3, 10, 60]) {
      expect(after(60 * seconds) / Math.expm1(seconds)).toBeCloseTo(1, 12);
    }
  }
});
