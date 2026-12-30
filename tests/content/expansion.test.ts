import { expect, test } from 'vitest';
import { LEVELS, SIDE } from '../../contract/fields.ts';
import { reachAt } from '../../contract/growth.ts';
import { addSpan } from '../../contract/time/dates.ts';
import { fieldAt } from '../../engine/brain/fields.ts';
import { packed } from '../../engine/stages/space/fields.ts';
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

test('the thermal field follows the same volume through clearing and a backwards jump', () => {
  const frames = cosmos.parts.flatMap((p) =>
    p.kind === 'cloud' && p.of === inCosmos('universe') ? (p.field ?? []) : [],
  );
  expect(frames).toHaveLength(18);
  const start = dateOf('-13787000000-01-01 00:00');
  const at = (years: number) => fieldAt(frames, addSpan(start, { days: years * 365.25, nanoseconds: 0 }));
  // Independent samples of the CAMB background. The render uses linear segments and rounds to kelvin.
  for (const [age, temperature] of [
    [100000, 6365],
    [380000, 2935],
    [650000, 2124],
  ] as const) {
    expect(Math.abs(at(age).kelvin - temperature)).toBeLessThan(1);
  }
  const middle = at(400000);
  expect(middle.share).toBeCloseTo((400000 - 1000) / (420000 - 1000), 3);
  expect(middle.kelvin).toBeCloseTo((2935 + 2765) / 2, 0);
  expect(frames.filter((f) => f.grid)).toHaveLength(3);
  expect(at(0).share).toBe(0);
  expect(at(15_000_000).share).toBe(1);
  expect(at(400000)).toEqual(middle);
  const texels = packed(middle.first, middle.next);
  expect(texels.length).toBe(2 * SIDE ** 3);
  expect(Math.min(...texels)).toBeLessThan(10);
  expect(Math.max(...texels)).toBeGreaterThan(245);
  for (const frame of frames) {
    if (!frame.grid) continue;
    const values = [...frame.grid].map((l) => LEVELS.indexOf(l));
    expect(values).toHaveLength(SIDE ** 3);
    const average = values.reduce((s, v) => s + v, 0) / values.length;
    expect(average).toBeCloseTo(31.5, 1);
  }
});
