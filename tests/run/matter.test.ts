import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { compassAt, pairOf, wayTo } from '../../contract/plane.ts';
import type { View } from '../../contract/view.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import type { Plan } from '../../engine/plan/plan.ts';
import type { Screen } from '../../engine/run/screen.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { knownFrom } from '../brain/cooked.ts';
import { WINDOW } from '../brain/views.ts';
import { type Cooked, cooked } from '../cook/cooked.ts';
import { worldOfMatter } from '../worlds/worlds.ts';
import { Host, pagesOn } from './host.ts';
import { madeUpPools } from './made-up-pools.ts';
import { Visitor } from './visitor.ts';

/*
 * A visit that leads into a piece of brick, over an imitated line of 30 Mbit/s and 60 ms. The pages are those of the cook.
 * What draws is made up, and tells which pictures it was given.
 */

afterEach(() => vi.unstubAllGlobals());

describe('on the way into a piece of brick', { timeout: 60_000 }, () => {
  const world = worldOfMatter('wall');
  const { name: release, firstView } = world.release;
  // A piece of brick is one block that was cut out.
  const { blockOpensAtReaches: OPENS } = limits.pictures.sample;
  let whole: Cooked;
  let pages: Awaited<ReturnType<typeof pagesOn>>;
  /** All of the release, held at once. */
  let known: Known;
  /** The width at which the brick begins to show. */
  let shows: number;
  beforeAll(async () => {
    whole = await cooked(world);
    [pages, known] = await Promise.all([pagesOn(whole.shelf), knownFrom(whole)]);
    shows = OPENS * (known.material('brick')?.[0]?.steps[0]?.reach ?? 0);
  });

  /** Zooms evenly by doublings, for so many seconds. */
  function zoomFor(visitor: Visitor, seconds: number, factor: number): void {
    const count = 60 * seconds;
    let done = 0;
    visitor.goOn(1000 * seconds, () => {
      if (done < count) visitor.act({ zoom: factor ** (1 / count) });
      done += 1;
    });
  }

  test('the sample is here before it shows, however fast somebody zooms', () => {
    // From half a kilometre to four centimetres in two seconds.
    const wide: View = { ...firstView, width: 500 };
    const missed: number[] = [];
    let seen = 0;
    const visitor = new Visitor(new Host(pages), release, {
      first: wide,
      sees({ view }, { plan }) {
        if (view.width >= shows || !plan) return;
        if (plan.samples) seen += 1;
        else missed.push(view.width);
      },
    });
    visitor.untilSettled();
    zoomFor(visitor, 2, 0.04 / 500);
    expect(visitor.untilSettled()).toBeLessThan(100);
    expect(missed).toEqual([]);
    expect(seen).toBeGreaterThan(20);
    const { view, parts, window } = visitor;
    expect(view.width).toBeCloseTo(0.04, 9);
    expect(parts.plan).toEqual(planOf(known, view, window));
  });

  test('a link right into it shows it after two answers in a row', () => {
    const host = new Host(pages);
    // So wide the first sample shows, and the one that lies in it does not yet.
    const visitor = new Visitor(host, release, { first: { ...firstView, width: 0.1 } });
    expect(visitor.untilSettled()).toBeLessThan(500);
    const { view, parts, window } = visitor;
    expect(parts.plan?.samples?.samples).toHaveLength(1);
    expect(parts.plan).toEqual(planOf(known, view, window));
    const [sample] = parts.plan?.samples?.samples ?? [];
    expect(host.asked.find(({ key }) => key === sample?.page)?.after).toBeLessThanOrEqual(2);
  });

  test('what draws it is built once the first sample is held, and the picture is drawn again when it is', () => {
    const drawn: Plan[] = [];
    const about = { asked: 0, isBuilt: false };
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
      draw: (plan) => drawn.push(plan),
      canDraw: ({ samples }) => about.isBuilt || samples === undefined,
      prepareForSample: () => {
        about.asked += 1;
      },
    };
    const told: string[] = [];
    const visitor = new Visitor(new Host(pages), release, {
      first: { ...firstView, width: 1e6 },
      sees: ({ settled }) => told.push(settled),
      screen,
    });
    // From so far away nothing leads there yet, and nobody pays for what draws it.
    expect(visitor.untilSettled()).toBeLessThan(1_000);
    expect(about.asked).toBe(0);
    expect(told.at(-1)).toBe('yes');

    zoomFor(visitor, 2, 0.02 / 1e6);
    visitor.goOn(1_000);
    expect(about.asked).toBeGreaterThan(0);
    expect(drawn.at(-1)?.samples).toBeDefined();
    // The picture stands, and says that it is not all there yet.
    expect(told.at(-1)).toBe('still coarse');
    const before = [drawn.length, told.length];
    visitor.goOn(1_000);
    expect([drawn.length, told.length]).toEqual(before);

    about.isBuilt = true;
    visitor.goOn(100);
    expect([drawn.length, told.length]).toEqual(before.map((count) => count + 1));
    expect(told.at(-1)).toBe('yes');
    visitor.goOn(1_000);
    expect(drawn).toHaveLength((before[0] ?? 0) + 1);
  });
});

// What lies under the middle is known only once the page with the wall is held, and only then its material is asked for.
test('a link right before a wall is settled soon, whichever page comes last', {
  timeout: 60_000,
}, async () => {
  const world = worldOfMatter('street');
  const { name: release, firstView } = world.release;
  const whole = await cooked(world);
  const [pages, known] = await Promise.all([pagesOn(whole.shelf), knownFrom(whole)]);
  // The eye leans back to the south. So it sees the southern wall of the tower, 40 m over the street.
  const place = pairOf(wayTo(compassAt([20, 30]), [28, 47], 1e6));
  const first: View = { ...firstView, width: 0.5, angles: { stars: place, ground: place } };
  const { samples, restsOn, lands } = planOf(known, first, WINDOW);
  expect(samples?.samples).not.toHaveLength(0);
  const heights = lands.flatMap(({ tiles }) => tiles.flatMap(({ heights }) => heights?.page ?? []));
  const shown = new Set([...restsOn.pages, ...heights]);
  expect(shown.size).toBeGreaterThan(4);
  for (const last of [undefined, ...shown]) {
    const host = new Host(pages);
    host.lateOf = (key) => (key === last ? 500 : 0);
    const visitor = new Visitor(host, release, { first });
    expect(visitor.untilSettled(), `the last was ${last}`).toBeLessThan(2_000);
    expect(visitor.parts.plan).toEqual(planOf(known, visitor.view, visitor.window));
  }
});
