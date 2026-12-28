import { expect, test } from 'vitest';
import type { MapOnGlobe, Plate } from '../../contract/parts.ts';
import type { Pair } from '../../contract/places.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { blockOf } from '../../cook/block.ts';
import { outsideOf } from '../../cook/outside/outside.ts';
import { carriedBy, carry } from '../../engine/brain/over.ts';
import { carried } from '../oracles/plates.ts';
import { inDegrees, side } from '../oracles/sides.ts';
import { tinyWorld } from '../worlds/worlds.ts';
import { dot, wayTo } from './plated.ts';
import { chances } from './views.ts';

const HOME = 'block:one/home';
/** From the first turn of any plate to the last one, in days. */
const [FIRST, LAST] = [-600_000_000_000, -3_000_000];

/** Tiny world one, whose planet has other plates. */
function withPlates(plates: readonly Plate[]): World {
  const world = tinyWorld('one');
  const parts = world.parts.map((part) => {
    return part.kind === 'map on a globe' && part.of === HOME ? ({ ...part, plates } as MapOnGlobe) : part;
  });
  return { ...world, parts };
}

test('a plate with a new pole at each of its dates lies where the oracle has it, at any date', () => {
  const { between } = chances(1809n);
  const place = (): Pair => [between(-180, 180), (Math.asin(between(-1, 1)) * 180) / Math.PI];
  const onDay = (day: number): ExactDate => ({ day: Math.floor(day), nanoseconds: 0 });
  const noDoubt = { days: 0, nanoseconds: 0 };
  const plates = Array.from({ length: 12 }, (_, nth): Plate => {
    // Some share a pole with the turn before, and there the plate may go round by more than half a turn.
    const dates = Array.from({ length: 2 + (nth % 5) }, () => between(FIRST, LAST)).sort((a, b) => a - b);
    let pole = place();
    const turns = dates.map((day, at) => {
      if (at % 3 !== 2) pole = place();
      return { date: { date: onDay(day), doubt: noDoubt }, pole, by: between(-300, 300) };
    });
    return { name: `plate ${nth}`, turns };
  });
  const world = withPlates(plates);
  const outside = outsideOf(blockOf(world), HOME);
  let furthest = 0;
  for (const { name, turns } of plates) {
    const dates = Array.from({ length: 40 }, () => onDay(between(FIRST - 1e10, LAST + 1e6)));
    for (const date of [...dates, ...turns.map(({ date }) => date.date)]) {
      const from = place();
      const now = carry(from, carriedBy(name, outside, date));
      const exact = inDegrees(carried(world, HOME, side(from), name, date));
      const apart = Math.sqrt(Math.max(0, 2 - 2 * dot(wayTo(now), wayTo(exact))));
      furthest = Math.max(furthest, apart);
      const back = carry(now, carriedBy(name, outside, date), 'back');
      expect(Math.sqrt(Math.max(0, 2 - 2 * dot(wayTo(back), wayTo(from))))).toBeLessThan(1e-7);
    }
  }
  // A place is told in degrees, and two directions so close can only be told apart to about this much of the radius.
  expect(furthest).toBeLessThan(1e-7);
});
