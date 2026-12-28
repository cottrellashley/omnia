import { expect, test } from 'vitest';
import { keptWhileNeeded } from '../../engine/gpu/spare.ts';

/** So many pictures of each kind, one after the other. Gives what was kept at each. */
function through(...stretches: readonly (readonly [isNeeded: boolean, pictures: number])[]): boolean[] {
  const isKept = keptWhileNeeded();
  return stretches.flatMap(([isNeeded, pictures]) =>
    Array.from({ length: pictures }, () => isKept(isNeeded)),
  );
}

test('nothing is made before something needs it', () => {
  expect(through([false, 5])).toEqual([false, false, false, false, false]);
});

test('it is there from the first picture that needs it, and for two seconds after the last', () => {
  const kept = through([false, 3], [true, 2], [false, 300]);
  expect(kept.indexOf(true)).toBe(3);
  const after = kept.length - 1 - kept.toReversed().indexOf(true) - 4;
  expect(after).toBeGreaterThanOrEqual(60);
  expect(after).toBeLessThanOrEqual(240);
  expect(kept.slice(3, 5 + after)).not.toContain(false);
});

test('a view that goes to and fro at the edge never has it made anew', () => {
  const toAndFro = Array.from({ length: 20 }, (_, at) => [at % 2 === 0, 30] as const);
  expect(through(...toAndFro)).not.toContain(false);
});
