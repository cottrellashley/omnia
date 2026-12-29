import { expect, test } from 'vitest';
import { reachAt } from '../../contract/growth.ts';
import { addSpan } from '../../contract/time/dates.ts';
import { cosmos, dateOf, inCosmos } from './sky.ts';

// CAMB 2.1.0, independent ages in elapsed days and physical radii in metres.
// The parameters and normalisation are in the log for the expansion history.
const held = [
  [639918, 2.175664272238e22],
  [1826250, 3.738846345541e22],
  [8400750, 8.380171848595e22],
  [35429250, 1.852680201421e23],
  [136019100, 4.039229686248e23],
  [237412500, 5.64257464428e23],
  [2008875000, 2.146805746062e24],
  [67571250000, 2.15268367548e25],
  [398122500000, 7.004937681439e25],
  [2995050000000, 2.832307355232e26],
  [4784775000000, 4.194201476224e26],
] as const;

test('one region expands through the same sizes in either direction', () => {
  const whole = cosmos.things.find(({ id }) => id === inCosmos('universe'));
  if (!whole?.reach) throw new Error('The universe needs a dated reach.');
  const { reach, life } = whole;
  const start = life.start.date;
  const at = (days: number) => reachAt(reach, start, addSpan(start, { days, nanoseconds: 0 }));
  const forward = held.map(([days]) => at(days));
  for (const [i, [, metres]] of held.entries()) {
    expect(Math.abs((forward[i] as number) / metres - 1)).toBeLessThan(0.001);
  }
  expect(held.toReversed().map(([days]) => at(days))).toEqual(forward.toReversed());
  expect(reachAt(reach, start, dateOf('2000-01-01 00:00'))).toBe(4.4e26);
  expect(reachAt(reach, start, start)).toBe(3.4e-28);
  expect(reachAt(reach, start, addSpan(start, { days: 0, nanoseconds: 1_000_000_000 }))).toBe(8.6e16);
});
