import { expect, test } from 'vitest';
import { shareOfWidth, stepAt, widthAtShare } from '../../apps/omnia/ruler.ts';
import { goalOf, stepsHere } from '../../apps/omnia/steps.ts';
import type { Around } from '../../engine/act/notices.ts';

/* The ruler of sizes: where a width stands on it, and which step on the way to a thing a width belongs to. */

const RULER = { smallest: 1.6e-35, largest: 8.8e26 };

test('the widest stands at the top of the ruler, and the Planck length at its foot', () => {
  expect([shareOfWidth(RULER, 8.8e26), shareOfWidth(RULER, 1.6e-35)]).toEqual([0, 1]);
  expect([shareOfWidth(RULER, 1e30), shareOfWidth(RULER, 1e-40)]).toEqual([0, 1]);
  expect(widthAtShare(RULER, 0)).toBe(8.8e26);
  expect(widthAtShare(RULER, 1) / 1.6e-35).toBeCloseTo(1, 12);
  expect(widthAtShare(RULER, -1)).toBe(8.8e26);
});

test('each doubling has the same room on it, and a place on it gives its width again', () => {
  const doubling = shareOfWidth(RULER, 1) - shareOfWidth(RULER, 2);
  for (let power = -34; power < 26; power += 1.7) {
    const width = 10 ** power;
    expect(shareOfWidth(RULER, width) - shareOfWidth(RULER, 2 * width)).toBeCloseTo(doubling, 12);
    expect(widthAtShare(RULER, shareOfWidth(RULER, width)) / width).toBeCloseTo(1, 10);
  }
});

test('a width belongs to the step that shows as wide a stretch, or nearly', () => {
  const steps = [
    ['The visible universe', 8.8e26],
    ['The Milky Way', 6.3e20],
    ['The Solar System', 1.5e13],
    ['The Earth', 2.2e7],
  ] as const;
  const around = steps.map(([name, width]) => ({ thing: `block:made/${name}`, name, width }));
  for (const [name, width] of steps) {
    for (const times of [0.05, 1, 20]) expect(stepAt(around, width * times)?.name).toBe(name);
  }
  // Half of the way between two of them, counted in doublings.
  const half = Math.sqrt(6.3e20 * 1.5e13);
  expect([stepAt(around, half * 1.01)?.name, stepAt(around, half / 1.01)?.name]).toEqual([
    'The Milky Way',
    'The Solar System',
  ]);
  expect(stepAt(around, 1e-20)?.name).toBe('The Earth');
  expect(stepAt([], 1)).toBeUndefined();
});

test('a town on the other side of the globe is no step of the picture, and a click flies to the town itself', () => {
  const globe: Around = { thing: 'block:made/earth', name: 'The Earth', width: 2.2e7 };
  const town: Around = { thing: 'block:made/town', name: 'The town', width: 2.3e4 };
  expect(stepAt([globe, town], 2e4)?.name).toBe('The town');
  expect(goalOf(town)).toEqual({ width: 2.3e4 });
  const elsewhere: Around = { ...town, isElsewhere: true };
  expect(stepAt([globe, elsewhere], 2e4)?.name).toBe('The Earth');
  expect(goalOf(elsewhere)).toEqual({ to: 'block:made/town' });
});

test('close journeys omit remote ground suggestions and keep steps in space', () => {
  const steps: Around[] = [
    { thing: 'block:made/moon', name: 'Moon', width: 4e6, isElsewhere: true },
    { thing: 'block:made/town', name: 'Town', width: 1e4, isOnGround: true, isElsewhere: true },
    { thing: 'block:made/bay', name: 'Bay', width: 1e4, isOnGround: true },
  ];
  expect(stepsHere(steps, true).map((step) => step.name)).toEqual(['Moon', 'Bay']);
  expect(stepsHere(steps, false)).toBe(steps);
});
