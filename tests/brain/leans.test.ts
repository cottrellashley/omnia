import { expect, test } from 'vitest';
import { type Fixed, fixedAlong, fromParent, groundAxes } from '../../engine/brain/fixed.ts';
import { atRest } from '../../engine/brain/rounds.ts';
import type { Way } from '../../engine/brain/tree.ts';
import type { Vector } from '../../engine/brain/vectors.ts';
import { groundAxes as exactAxes, middleOf } from '../oracles/pin.ts';
import { toNumber } from '../oracles/precise.ts';
import { type Vector as Exact, subtract } from '../oracles/vectors.ts';
import { randomWholes } from '../random.ts';
import { leaningWorld } from '../worlds/leaning.ts';
import { blockOf } from './known.ts';

/** How far a place may be off, for each metre that it lies from the middle of its parent, and an axis for its length. */
const HAIR = 1e-13;

test('everything lies and turns as the precise oracle says, wherever its leans count from, and also by keys', () => {
  const random = randomWholes(142n);
  const met = new Set<string>();
  const byKeys = { orbits: 0, turns: 0 };
  for (let round = 0; round < 150; round += 1) {
    const { world } = leaningWorld(random);
    const { things } = blockOf(world);
    // Any date since the start of this world.
    const date = { day: random(-1_460_000_000_000, 366), nanoseconds: random(0, 86_400_000_000_000) };
    for (const { id, parent = id, place, frame } of world.things) {
      const words = `${id} at ${JSON.stringify(date)} in ${JSON.stringify(world.things)}`;
      const way = things.get(id)?.way as Way;
      const [thing, lies] = [way.at(-1), fixedAlong(way).at(-1)] as [Way[number], Fixed];
      const exact = subtract(middleOf(world, id, date), middleOf(world, parent, date));
      expect(off(fromParent(thing, lies, atRest(date)), exact), words).toBeLessThanOrEqual(
        lies.distance * HAIR,
      );
      const axes = exactAxes(world, id, date);
      for (const [at, axis] of groundAxes(thing, lies, atRest(date)).entries()) {
        expect(off(axis, axes[at] as Exact), words).toBeLessThan(HAIR);
      }
      const orbit = place && 'orbit' in place ? place.orbit : undefined;
      met.add(`${orbit?.lean?.against}, ${frame.lean?.against}`);
      if (orbit && 'keys' in orbit) byKeys.orbits += 1;
      if (frame.turn && 'keys' in frame.turn) byKeys.turns += 1;
    }
  }
  expect([...met].sort()).toEqual([
    'axes, axes',
    'axes, orbit',
    'orbit, axes',
    'orbit, orbit',
    'undefined, undefined',
  ]);
  expect(Math.min(...Object.values(byKeys))).toBeGreaterThan(100);
});

/** How far a way lies from the exact one at most, along any one of the three axes. */
function off(way: Vector, exact: Exact): number {
  return Math.max(...way.map((share, on) => Math.abs(share - toNumber(exact[on] ?? 0n))));
}
