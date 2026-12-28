import { expect, test } from 'vitest';
import type { Orbit, Turn } from '../../contract/places.ts';
import { type ExactDate, toNanoseconds } from '../../contract/time/dates.ts';
import * as exact from '../../contract/turns.ts';
import { degreesRound, onceRoundAt, radiusAt } from '../../engine/brain/gone-round.ts';
import { randomWholes } from '../random.ts';
import { leaningWorld } from '../worlds/leaning.ts';

test('whatever is asked in between, each round is told as the contract has it on that date', () => {
  const random = randomWholes(151n);
  let again = 0;
  for (let round = 0; round < 40; round += 1) {
    const { things } = leaningWorld(random).world;
    const orbits = things.flatMap(({ place }) => (place && 'orbit' in place ? [place.orbit] : []));
    const rounds: readonly (Orbit | Turn)[] = [...orbits, ...things.flatMap(({ frame }) => frame.turn ?? [])];
    const dates = Array.from({ length: 3 }, (): ExactDate => {
      return { day: random(-1_460_000_000_000, 366), nanoseconds: random(0, 86_400_000_000_000) };
    });
    let last: ExactDate | undefined;
    for (let asked = 0; asked < 30; asked += 1) {
      // The same date also comes as another record, as from another view.
      const date = { ...(dates[random(0, 3)] as ExactDate) };
      if (last?.nanoseconds === date.nanoseconds) again += 1;
      last = date;
      for (const one of rounds) {
        expect(degreesRound(one, date)).toBe(exact.degreesRound(one, date));
        expect(onceRoundAt(one, date)).toBe(Number(toNanoseconds(exact.periodAt(one, date))));
      }
      for (const orbit of orbits) expect(radiusAt(orbit, date)).toBe(exact.radiusAt(orbit, date));
    }
  }
  expect(again).toBeGreaterThan(100);
});
