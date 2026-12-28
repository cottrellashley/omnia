import { describe, expect, test } from 'vitest';
import type { Outside } from '../../contract/outside.ts';
import { addSpan, compareDates } from '../../contract/time/dates.ts';
import type { World } from '../../contract/world.ts';
import { ballAt } from '../../engine/brain/balls.ts';
import { ballAt as ballInTruth, comeTo } from '../oracles/ground.ts';
import { tinyWorld, WORLDS } from '../worlds/worlds.ts';
import { blockOf } from './known.ts';
import { lotsOf, roundTick } from './views.ts';

/* What a body is at a date: its phase, its size and its light, while it goes from one phase to the next as well. */

/** The same world, but every other phase of each body gives light and is flat. So both come and go with the phases. */
function flickering(world: World): World {
  const parts = world.parts.map((part) => {
    if (part.kind !== 'body') return part;
    const phases = part.phases.map(({ light: _, ...phase }, at) => {
      const light = { watts: 1e26 * (at + 1), kelvin: 3000 + 100 * at };
      return at % 2 === 0 ? { ...phase, flat: 0.3 / (at + 1), light } : phase;
    });
    return { ...part, phases };
  });
  return { ...world, parts };
}

const CASES: readonly [string, World][] = WORLDS.flatMap((name): [string, World][] => [
  [`tiny world ${name}`, tinyWorld(name)],
  [`tiny world ${name}, with light and flatness that come and go`, flickering(tinyWorld(name))],
]);

describe.each(CASES)('%s', (_, world) => {
  const block = blockOf(world);
  const bodies = world.parts.filter((part) => part.kind === 'body');
  const outsideOf = (id: string) => block.things.get(id)?.way.at(-1) as Outside;

  /** Holds the ball of a body at a date against the oracle, and says whether it is on its way to its next phase. */
  function expectSameBall(id: string, date: Parameters<typeof ballAt>[1]): 'none' | 'at rest' | 'on its way' {
    const [mine, exact] = [ballAt(outsideOf(id), date), ballInTruth(world, id, date)];
    const words = `${id} at ${JSON.stringify(date)}`;
    if (!exact) {
      expect(mine, words).toBeUndefined();
      return 'none';
    }
    const { share, radius, flat, light, ...rest } = exact;
    expect(mine, words).toEqual({
      ...rest,
      share: expect.closeTo(share, 12),
      radius: expect.closeTo(radius, 6),
      flat: expect.closeTo(flat, 12),
      ...(light && {
        light: { watts: expect.closeTo(light.watts, -15), kelvin: expect.closeTo(light.kelvin, 9) },
      }),
    });
    return exact.from ? 'on its way' : 'at rest';
  }

  test('each ball is what the oracle says at 1,000 random dates', () => {
    const lots = lotsOf(world, 81n);
    const count = { none: 0, 'at rest': 0, 'on its way': 0 };
    for (let at = 0; at < 1000; at += 1) {
      const { of, phases } = lots.oneOf(bodies);
      const { date: start, takes } = lots.oneOf(phases);
      const days = lots.whole(0, (takes?.days ?? 0) + 1);
      const date =
        start && takes && lots.isSo() ? addSpan(start.date, { days, nanoseconds: 0 }) : lots.date(of);
      count[expectSameBall(of, date)] += 1;
    }
    for (const [what, times] of Object.entries(count)) expect(times, what).toBeGreaterThan(50);
  });

  test('and so it is one tick before, on and after both ends of every change', () => {
    let changes = 0;
    for (const { of, phases } of bodies) {
      for (const phase of phases) {
        const [start, end] = [phase.date?.date, comeTo(phase)];
        if (!start || !end) continue;
        const seen = [start, end].flatMap(roundTick).map((date) => expectSameBall(of, date));
        if (compareDates(start, end) === 0) continue;
        // Where it takes some time, it is on its way from the first instant to the last one before the end.
        const [rest, way] = ['at rest', 'on its way'];
        expect(seen).toEqual([rest, way, way, way, rest, rest]);
        changes += 1;
      }
    }
    expect(changes).toBeGreaterThan(1);
  });
});
