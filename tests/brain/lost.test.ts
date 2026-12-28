import { describe, expect, test } from 'vitest';
import type { ThingEntry } from '../../contract/directory.ts';
import { linkOf, readLink } from '../../contract/link.ts';
import type { Id } from '../../contract/names.ts';
import { faultsOnWay, openedIn } from '../../contract/opened.ts';
import type { Phase } from '../../contract/parts.ts';
import { addSpan, compareDates, type ExactDate, spanBetween, spanOf } from '../../contract/time/dates.ts';
import { STILL } from '../../contract/time/pace.ts';
import type { View } from '../../contract/view.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Plan, Spot } from '../../engine/plan/plan.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { type About, aboutAt } from '../oracles/about.ts';
import { whatExists } from '../oracles/exists.ts';
import { groundUnder, isStable, placeOnGround } from '../oracles/ground.ts';
import { widestOn } from '../oracles/growth.ts';
import { pictureOf } from '../oracles/picture.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, dateTo, knownIn, wayTo, widthTo } from './known.ts';
import { instantsOf, lotsOf, roundTick, turningPointsOf, WINDOW } from './views.ts';

/*
 * Gate 2: the visitor is never lost. Whatever changes, the plan is about the thing that was chosen. It says so where that
 * is not there, and what stands in for it then. The date and the width stay as they were set, and nothing is shown that
 * is not there.
 */

const JOIN = limits.pictures.groundJoin.atRadii;

describe.for(WORLDS)('tiny world %s', { timeout: 60_000 }, (name) => {
  const world = tinyWorld(name);
  const known = knownIn(blockOf(world));
  const { ruler, present } = world.release;
  const instants = instantsOf(world);
  const there = new Map<string, ReadonlySet<Id>>();

  /** What is there at a date. Many views share a date, so each is asked once. */
  function thereAt(date: ExactDate): ReadonlySet<Id> {
    const key = `${date.day} ${date.nanoseconds}`;
    const found = there.get(key) ?? new Set(whatExists(world, date).things);
    there.set(key, found);
    return found;
  }

  function expectNotLost(view: View, plan: Plan, { state, about }: About): void {
    const words = JSON.stringify(view);
    // No date or width was changed for the person, and no other thing was chosen. The picture is told as wide as it was at
    // the last click, for as long as anything is left over of that.
    expect([plan.date, plan.chosen.thing], words).toEqual([view.date, view.chosen]);
    if (view.away) expect(plan.width / pictureOf(world, view).width, words).toBeCloseTo(1, 11);
    else expect(plan.width, words).toBe(view.width);
    // It says whether the chosen thing is there, and what is shown in its place.
    expect([plan.chosen.state, plan.chosen.about], words).toEqual([state, about]);
    // Nothing is shown that is not there.
    const shown = [
      ...plan.things.map(({ thing }) => thing),
      ...plan.orbits.map(({ of }) => of),
      ...plan.lamps.map(({ thing }) => thing),
      ...plan.shadows.flatMap(({ on, of, lamp }) => [on, of, lamp]),
      ...plan.globes.map(({ of }) => of),
    ];
    const isThere = thereAt(view.date);
    expect(
      shown.filter((id) => !isThere.has(id)),
      words,
    ).toEqual([]);
    // The plan is whole: it has an eye, and something at the centre.
    expect(plan.eye?.from.every(Number.isFinite), words).toBe(true);
    expect(plan.centre, words).toBeDefined();
    expect(plan.needs, words).toEqual([]);
  }

  /**
   * With nothing left over of a click, the chosen thing or what stands in for it is in the picture at every width. It is
   * shown there itself, or as part of the mark of something that it lies in.
   */
  function expectInPicture(view: View, plan: Plan, { about }: About): void {
    const words = JSON.stringify(view);
    const ground = placeOnGround(world, about) && groundUnder(world, about, view.date);
    // While the ground under such a thing comes or goes, the eye is still on its way to it, by the date (D-0048).
    if (ground?.from && isInFront(view, ground.from) !== isInFront(view, ground.phase)) return;
    const [right = 1, up = 1, toward = 0] = plan.chosen.at ?? [];
    const { perspective = 0 } = plan.eye ?? {};
    /** How far from the chosen thing something is drawn, or how far from the middle of the picture. */
    const apart = (at: Spot, from: Spot = [0, 0, 0]) => {
      const [one, other] = [at, from].map((spot) => 1 - perspective * spot[2]) as [number, number];
      return one > 0 ? Math.hypot(at[0] / one - from[0] / other, at[1] / one - from[1] / other) : 1;
    };
    expect(apart([right, up, toward]), words).toBeLessThan(0.5);
    if (!thereAt(view.date).has(about)) return;
    // Far out, the place under the eye may lie on the far side of the globe.
    if (ground && !isInFront(view, ground.phase)) return;
    const way = wayTo(world, about);
    const near = plan.things.filter(({ thing, at, strength, sign, ball }) => {
      const isBeside = apart(at, [right, up, toward]) < 1 / (JOIN / 2);
      return way.includes(thing) && strength * Math.max(sign, ball ? 1 : 0) > 0.4 && isBeside;
    });
    const isAllRound = plan.things.some(({ thing, drawn }) => thing === about && drawn === 'contents');
    expect(near.length > 0 || isAllRound, `${toward} ${words}`).toBe(true);
  }

  function isInFront({ width }: View, phase: Phase): boolean {
    return isStable(phase) && width < JOIN * phase.radius;
  }

  /** Every stretch of dates in which nothing starts, ends or changes: its first instant, its last, and one amid it. */
  function everyDate(): ExactDate[] {
    const amid = instants.flatMap((from, at) => {
      const { days, nanoseconds } = spanBetween(from, instants[at + 1] ?? from);
      return addSpan(from, {
        days: Math.floor(days / 2),
        nanoseconds: Math.floor(nanoseconds / 2) + ((days % 2) * 86_400_000_000_000) / 2,
      });
    });
    return [...instants.flatMap(roundTick), ...amid];
  }

  /** Every stretch of widths in which nothing begins or ends on the way in to a thing: both ends, and one amid it. */
  function everyWidth(id: Id): number[] {
    const ends = [...new Set([ruler.smallest, ...turningPointsOf(world, id), ruler.largest])]
      .filter((width) => width >= ruler.smallest && width <= ruler.largest)
      .sort((a, b) => a - b);
    return ends.flatMap((width, at) => {
      const amid = Math.sqrt(width * (ends[at + 1] ?? width));
      return [width * (1 - 2 ** -53), width, amid].filter((width) => width >= ruler.smallest);
    });
  }

  describe('in every stretch of dates and of widths, a plan is about the chosen thing and shows what is there', () => {
    const dates = everyDate();

    test.for(world.things.map(({ id }) => id))('%s', (chosen) => {
      const lots = lotsOf(world, 51n);
      const widths = everyWidth(chosen);
      for (const date of dates) {
        const about = aboutAt(world, chosen, date);
        const angles = { stars: lots.side(), ground: lots.side() };
        for (const width of widths) {
          const view: View = {
            release: name,
            chosen,
            pin: { follows: 'body' },
            angles,
            width,
            date,
            pace: STILL,
            layers: [],
            marks: [],
          };
          const plan = planOf(known, view, WINDOW);
          expectNotLost(view, plan, about);
          expectInPicture(view, plan, about);
        }
      }
    });

    test('some of them are there, some are not yet, and some are over', () => {
      const states = world.things.flatMap(({ id }) => dates.map((date) => aboutAt(world, id, date).state));
      expect(new Set(states).size).toBeGreaterThan(2);
    });
  });

  test('10,000 changes of the date, the choice and the width at once lose nothing and swap nothing', () => {
    const lots = lotsOf(world, 52n);
    let view: View = lots.view();
    for (let step = 0; step < 10_000; step += 1) {
      const id = lots.thing();
      const date = lots.date(id);
      const width = Math.min(lots.width(id), widestOn(world, id, date) * (1 - 1e-12));
      const next = choose(known, view, id);
      if (!next) throw new Error(`${id} cannot be chosen from ${JSON.stringify(view)}`);
      // Where the width and the date change in one step, the date goes first.
      view = widthTo(known, dateTo(known, world, next, date), width);
      expect([view.chosen, view.date, view.width]).toEqual([id, date, width]);
      expectNotLost(view, planOf(known, view, WINDOW), aboutAt(world, id, date));
      // Whatever a person does, the link of the view opens it again as it is.
      const opened = openedIn(readLink(linkOf(view)).value as View, world.release);
      expect(opened).toEqual({ value: view });
      const [way, wayToKept] = [id, view.kept?.thing ?? id].map((id) => (known.thing(id) as ThingEntry).way);
      expect(faultsOnWay(view, way ?? [], wayToKept)).toEqual([]);
    }
  });

  test('a chosen thing that exists again is seen as it was before it went', () => {
    const lots = lotsOf(world, 53n);
    let count = 0;
    for (const { id: chosen, life } of world.things) {
      const [start, end] = [life.start.date, life.end?.date];
      const beyond = [
        addSpan(start, spanOf(-1n)),
        ...(end ? [end] : []),
        instants[0] as ExactDate,
        present,
      ].filter((date) => !thereAt(date).has(chosen) && compareDates(date, instants[0] as ExactDate) >= 0);
      for (const away of beyond) {
        for (let at = 0; at < 20; at += 1) {
          const { days } = spanBetween(start, end ?? present);
          const date = addSpan(start, { days: lots.whole(0, days + 1), nanoseconds: 0 });
          if (!thereAt(date).has(chosen)) continue;
          const view: View = { ...lots.view(), pin: { follows: 'body' }, chosen, date };
          const back = dateTo(known, world, dateTo(known, world, view, away), date);
          const [before, after] = [view, back].map((side) => planOf(known, side, WINDOW)) as [Plan, Plan];
          expect(after.chosen.state).toBe('there');
          expect(after.eye?.frame).toBe(before.eye?.frame);
          for (const on of [0, 1] as const) {
            expect(after.eye?.from[on], JSON.stringify(view)).toBeCloseTo(
              before.eye?.from[on] ?? Number.NaN,
              9,
            );
          }
          expect(after.eye?.turned, JSON.stringify(view)).toBeCloseTo(before.eye?.turned ?? Number.NaN, 9);
          count += 1;
        }
      }
    }
    expect(count).toBeGreaterThan(100);
  });
});
