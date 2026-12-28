import { expect, test } from 'vitest';
import type { View } from '../../contract/view.ts';
import type { World } from '../../contract/world.ts';
import { AT_REST, type Going, viewAfter } from '../../engine/brain/ahead.ts';
import { choose } from '../../engine/brain/moves.ts';
import { planOf } from '../../engine/brain/plan.ts';
import type { Known } from '../../engine/plan/known.ts';
import limits from '../../limits/limits.json' with { type: 'json' };
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf, finelyMapped, knownIn } from './known.ts';
import { WINDOW } from './views.ts';

/*
 * How long one plan takes on the machine that runs this test. That is a fact about this machine, and no claim about a
 * laptop. Only a laptop can prove the limit. What this test catches is a plan that has become many times slower.
 */

/** One picture after another, as a person would make them: a power of ten a second, some drags, some clicks and dates. */
function journeyThrough(known: Known, { release, things }: World): View[] {
  const { largest } = release.ruler;
  const pictures = WINDOW.quality.pictures;
  const planet = things.find(({ id }) => known.outside(id)?.maps.length)?.id ?? release.firstView.chosen;
  const views: View[] = [];
  let view = choose(known, release.firstView, planet) ?? release.firstView;
  const go = (going: Going, seconds: number, daysASecond = 0) => {
    const pace = { days: daysASecond, nanoseconds: 0 };
    for (let picture = 0; picture < seconds * pictures; picture += 1) {
      view = viewAfter(known, { ...view, pace }, WINDOW, going, 1000 / pictures);
      views.push(view);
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
  return views;
}

test.for(WORLDS)(
  'over a journey through tiny world %s, a plan takes far less than its limit',
  { timeout: 60_000 },
  (name) => {
    const world = finelyMapped(tinyWorld(name));
    const known = knownIn(blockOf(world));
    const views = journeyThrough(known, world);
    // The limit is for a warm view, whose pages have been read before.
    for (const view of views) planOf(known, view, WINDOW);
    let tiles = 0;
    const times = views.map((view) => {
      const start = performance.now();
      const { globes } = planOf(known, view, WINDOW);
      const took = performance.now() - start;
      for (const { layers } of globes) for (const layer of layers) tiles += layer.tiles.length;
      return took;
    });
    times.sort((a, b) => a - b);
    const [middle, most, nearlyAll, longest] = [0.5, 0.95, 0.99, 1].map((share) => {
      return times[Math.min(times.length - 1, Math.floor(share * times.length))] ?? 0;
    }) as [number, number, number, number];
    const said = [middle, most, nearlyAll, longest].map((ms) => ms.toFixed(2));
    console.log(
      `One plan on this machine, over ${views.length} pictures of tiny world ${name}: ${said[0]} ms in the middle, ` +
        `${said[1]} ms or less for 95 of 100, ${said[2]} ms for 99 of 100, and ${said[3]} ms at the longest`,
    );
    expect(tiles).toBeGreaterThan(views.length);
    expect(middle).toBeLessThan(limits.time.brain.atMostMs);
  },
);
