import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import type { View } from '../../contract/view.ts';
import { type Crew, gatherCrew } from '../../cook/work/crew.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import { knownFrom } from '../brain/cooked.ts';
import { cooked } from '../cook/cooked.ts';
import { drifting } from '../cook/restless.ts';
import { randomWholes } from '../random.ts';
import { Host, pagesOn } from './host.ts';
import { Visitor } from './visitor.ts';

/*
 * A globe that changes all over on more dates than the page of its parent has room for, seen from so far that it is drawn
 * from its coarse looks. The pages of the cook come over an imitated line of 30 Mbit/s and 60 ms.
 */

const GLOBE = 'block:small/globe';

afterEach(() => vi.unstubAllGlobals());

describe('a globe with a long history, seen from afar', () => {
  const world = drifting(40);
  const { name: release, firstView } = world.release;
  let crew: Crew;
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  /** All of the release, held at once. */
  let known: Known;
  beforeAll(async () => {
    crew = gatherCrew();
    const whole = await cooked(world, crew);
    [pages, known] = await Promise.all([pagesOn(whole.shelf), knownFrom(whole)]);
  });
  afterAll(() => crew.dismiss());

  /** The globe at rest on a date. From afar it is a disc of a quarter of the picture. */
  function viewOn(date: ExactDate, width = 8e6): View {
    return { ...firstView, date, width, pace: { days: 0, nanoseconds: 0 } };
  }

  /** The pages that tell the coarse look on the dates that the page of the parent leaves out. */
  function earlierLooks() {
    const { inside = '' } = known.outside('block:small/space') ?? {};
    const [earlier] = known.children(inside)?.find(({ outside }) => outside.id === GLOBE)?.earlier ?? [];
    if (!earlier) throw new Error('This globe has a long history.');
    return earlier;
  }

  test('a link to any date shows the look of that date within a second, after two answers in a row', () => {
    const random = randomWholes(191n);
    const { until, levels } = earlierLooks();
    const names = new Set(levels.flat().map(({ page }) => page));
    let early = 0;
    for (let at = 0; at < 40; at += 1) {
      const view = viewOn({ day: -random(0, 300_000), nanoseconds: 0 });
      const host = new Host(pages);
      const visitor = new Visitor(host, release, { first: view });
      expect(visitor.untilSettled()).toBeLessThan(1_000);
      const { plan } = visitor.parts;
      expect(plan).toEqual(planOf(known, view, visitor.window));
      const ball = plan?.things.find(({ thing }) => thing === GLOBE)?.ball;
      expect(ball?.areLooksHeld).toBe(true);
      if (compareDates(view.date, until) >= 0) continue;
      early += 1;
      const asked = host.asked.filter(({ key }) => names.has(key));
      expect(Math.min(...asked.map(({ after }) => after))).toBe(2);
    }
    expect(early).toBeGreaterThan(20);
  });

  test('while time runs through all of it, either way, at any pace, from afar and close by, every picture has a look', () => {
    const { until, levels } = earlierLooks();
    const [last] = levels.at(-1) ?? [];
    const start = levels[0]?.[0]?.from as ExactDate;
    const read = new Set<string>();
    const runs = [0.5, 2, 8].flatMap((seconds) => [8e6, 5e5].map((width) => ({ seconds, width })));
    for (const { seconds, width } of runs) {
      for (const way of [1, -1]) {
        const days = Math.round((until.day - start.day) / seconds);
        const visitor = new Visitor(new Host(pages), release, {
          first: viewOn(way > 0 ? start : until, width),
          sees: (_, { plan }) => {
            if (!isRunning) return;
            const ball = plan?.things.find(({ thing }) => thing === GLOBE)?.ball;
            pictures += 1;
            if (!ball?.areLooksHeld) without += 1;
            for (const { faces } of ball?.layers ?? []) {
              for (const { now } of faces) if (typeof now === 'object') read.add(now.page);
            }
          },
        });
        let [isRunning, pictures, without] = [false, 0, 0];
        visitor.untilSettled();
        visitor.goOn(1_000);
        isRunning = true;
        visitor.act({ pace: { days: way * days, nanoseconds: 0 } });
        visitor.goOn(seconds * 1_000);
        expect(pictures).toBeGreaterThan(seconds * 55);
        expect(without, `of ${pictures} pictures, at ${way * days} days in a second, ${width} m wide`).toBe(
          0,
        );
      }
    }
    // At the fastest pace one page is enough. At the slowest one those with every key are read.
    expect(read).toContain(last?.page);
    expect((levels[0] ?? []).filter(({ page }) => read.has(page)).length).toBeGreaterThan(1);
  });
});
