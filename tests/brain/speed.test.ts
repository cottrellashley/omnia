import { describe, expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { AT_REST, type Going, nextPages, viewAfter } from '../../engine/brain/ahead.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, knownIn } from './known.ts';
import { WINDOW } from './views.ts';

/*
 * How long the brain takes for one picture on the machine that runs this test: for its plan, and for the order of loading
 * that follows it. That is a fact about this machine, and no claim about a laptop. Only a laptop can prove the limit. What
 * this test catches is a brain that has become many times slower.
 */

/** One picture of a journey, and how the view goes on from it. */
interface Step {
  readonly view: View;
  readonly going: Going;
}

/** One picture after another, as a person would make them: a power of ten a second, some drags, some clicks and dates. */
function journeyThrough(known: Known, { release, things }: World): Step[] {
  const { largest } = release.ruler;
  const pictures = WINDOW.quality.pictures;
  const planet = things.find(({ id }) => known.outside(id)?.maps.length)?.id ?? release.firstView.chosen;
  const steps: Step[] = [];
  let view = choose(known, release.firstView, planet) ?? release.firstView;
  const go = (going: Going, seconds: number, daysASecond = 0) => {
    const pace = { days: daysASecond, nanoseconds: 0 };
    for (let picture = 0; picture < seconds * pictures; picture += 1) {
      view = viewAfter(known, { ...view, pace }, WINDOW, going, 1000 / pictures);
      steps.push({ view, going });
    }
  };
  /** Zooms to a width at one power of ten a second. */
  const zoomTo = (width: number, hand: Going['hand'] = [0, 0], daysASecond = 0) => {
    const powers = Math.log10(width / view.width);
    go({ zoom: Math.sign(powers), hand }, Math.abs(powers), daysASecond);
  };
  for (const { id } of things.toSpliced(4)) {
    zoomTo(largest);
    zoomTo(1e3);
    zoomTo(3e7, [0.3, 0.1]);
    go({ zoom: 0, hand: [0.2, 0] }, 4, -1e9);
    go(AT_REST, 2, 1e9);
    zoomTo(1e4, [0.1, 0.1], 100);
    view = choose(known, view, id) ?? view;
    zoomTo(1e10);
    view = choose(known, view, planet) ?? view;
  }
  return steps;
}

/** What some times come to, in ms: in the middle, for 95 of 100, for 99 of 100, and the longest. */
function sharesOf(times: readonly number[]): {
  readonly middle: number;
  readonly most: number;
  readonly said: string;
} {
  const sorted = times.toSorted((a, b) => a - b);
  const [middle, most, nearlyAll, longest] = [0.5, 0.95, 0.99, 1].map((share) => {
    return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;
  }) as [number, number, number, number];
  const said = [middle, most, nearlyAll, longest].map((ms) => ms.toFixed(2));
  return {
    middle,
    most,
    said:
      `${said[0]} ms in the middle, ${said[1]} ms or less for 95 of 100, ${said[2]} ms for 99 of 100, and ` +
      `${said[3]} ms at the longest`,
  };
}

describe.for(WORLDS)('over a journey through tiny world %s', { timeout: 60_000 }, (name) => {
  const world = finelyMapped(tinyWorld(name));
  const known = knownIn(blockOf(world));
  const journey = journeyThrough(known, world);

  test('a plan takes far less than the limit of the brain', () => {
    // The limit is for a warm view, whose pages have been read before.
    for (const { view } of journey) planOf(known, view, WINDOW);
    let tiles = 0;
    const times = journey.map(({ view }) => {
      const start = performance.now();
      const { globes } = planOf(known, view, WINDOW);
      const took = performance.now() - start;
      for (const { layers } of globes) for (const layer of layers) tiles += layer.tiles.length;
      return took;
    });
    const { middle, said } = sharesOf(times);
    console.log(`One plan on this machine, over ${journey.length} pictures of tiny world ${name}: ${said}`);
    expect(tiles).toBeGreaterThan(journey.length);
    expect(middle).toBeLessThan(limits.time.brain.atMostMs);
  });

  test('a plan and the longest part of the order of loading stay near the limit of the brain', () => {
    // While the view moves, the loader makes the order anew for every third picture, and takes one part of it after each.
    // With all of it held it goes through the whole of the order, and that takes the longest.
    let asked = 0;
    const inMs = (work: () => unknown) => {
      const start = performance.now();
      work();
      return performance.now() - start;
    };
    /** How long the plan of a picture takes, and then each part of the order. */
    const timed = ({ view, going }: Step): number[] => {
      const next = nextPages(known, view, WINDOW, { going, wait: 170 }, () => {
        asked += 1;
        return true;
      });
      const parts = [0, 1, 2].map(() => inMs(() => next.next()));
      return [inMs(() => planOf(known, view, WINDOW)), ...parts];
    };
    const overGround = journey.filter((step, at) => {
      if (at % 9 > 0) return false;
      asked = 0;
      timed(step);
      return asked > 0;
    });
    // The best of some goes, so that whatever else this machine does counts for little.
    const times = overGround.map((step) => {
      const goes = Array.from({ length: 6 }, () => timed(step));
      const [plan = 0, ...parts] = [0, 1, 2, 3].map((at) => Math.min(...goes.map((times) => times[at] ?? 0)));
      return plan + Math.max(...parts);
    });
    const { middle, most, said } = sharesOf(times);
    console.log(
      `A plan and the longest part of the order after it, over ${times.length} pictures of the ground of tiny world ` +
        `${name}: ${said}`,
    );
    expect(times.length).toBeGreaterThan(150);
    expect(middle).toBeLessThan(limits.time.brain.atMostMs);
    // Alone on the machine this was 1.8 ms, and 2.5 ms with the other tests running beside it. So the limit itself can be
    // held for 95 of 100 only on a machine that does nothing else. The order in one piece took 7 to 10 ms, and is caught.
    expect(most).toBeLessThan(2 * limits.time.brain.atMostMs);
  });
});
