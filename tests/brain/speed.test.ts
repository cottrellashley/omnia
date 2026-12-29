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
 * this test catches is a brain that has become slower.
 *
 * One machine in the cloud is up to three times as slow as another, and as itself an hour before. So a fixed piece of work
 * is timed beside the brain. On a machine that is slower at that, the brain may take as many times as long.
 */

/**
 * A piece of work of the kind that the brain does, and that never changes with it: short lists of numbers are made and let
 * go, angles are worked out, and names are looked up.
 */
function pieceOfWork(): number {
  const places = new Map<string, readonly number[]>();
  let at: readonly number[] = [1, 0, 0];
  for (let step = 0; step < 1500; step += 1) {
    const [sine, cosine] = [Math.sin(step / 100), Math.cos(step / 100)];
    const [x = 0, y = 0, z = 0] = at;
    at = [cosine * x - sine * y, sine * x + cosine * y, z + Math.hypot(x, y)].map((part) => 0.999 * part);
    places.set(`thing ${step % 97}`, at);
  }
  return [...places.values()].reduce((sum, [x = 0]) => sum + x, 0);
}

/** How long that took, in ms, on a machine on which a plan and the order after it took 1.4 ms in the middle. */
const WORK_TAKES = 0.2;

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
      // Without stopping at any breath, a part takes the longest that it can.
      const untilPause = () => {
        while (next.next().value === 'breath');
      };
      const parts = [0, 1, 2].map(() => inMs(untilPause));
      return [inMs(() => planOf(known, view, WINDOW)), ...parts];
    };
    const overGround = journey.filter((step, at) => {
      if (at % 9 > 0) return false;
      asked = 0;
      timed(step);
      return asked > 0;
    });
    // The best of some goes, so that whatever else this machine does counts for little.
    const work: number[] = [];
    const times = overGround.map((step) => {
      const goes = Array.from({ length: 6 }, () => [...timed(step), inMs(pieceOfWork)]);
      const least = (at: number) => Math.min(...goes.map((times) => times[at] ?? 0));
      work.push(least(4));
      return least(0) + Math.max(least(1), least(2), least(3));
    });
    const { middle, most, said } = sharesOf(times);
    const slower = Math.max(1, sharesOf(work).middle / WORK_TAKES);
    console.log(
      `A plan and the longest part of the order after it, over ${times.length} pictures of the ground of tiny world ` +
        `${name}: ${said}. The fixed piece of work took ${sharesOf(work).said}`,
    );
    expect(times.length).toBeGreaterThan(150);
    expect(middle).toBeLessThan(slower * limits.time.brain.atMostMs);
    // On a machine in the cloud, with nothing beside it, this was 1.2 to 3.4 ms by the hour. So here the limit itself
    // cannot be held for 95 of 100. The order in one piece took 7 to 10 ms, and is caught.
    expect(most).toBeLessThan(2 * slower * limits.time.brain.atMostMs);
  });
});
