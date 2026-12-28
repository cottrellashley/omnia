import { expect, test } from 'vitest';
import { numberOfLook, piecesOfLooks } from '../../../kit/looks/looks.ts';
import { NAMES_OF_LOOKS } from '../../../kit/looks/names.ts';

test('the names that the cook lets through are those of the looks that shaders have, and no others', () => {
  const files = piecesOfLooks().map(({ file }) => file);
  for (const name of NAMES_OF_LOOKS) {
    expect(files).toContain(`kit/looks/${name.replaceAll(' ', '-')}.wgsl`);
    if (name !== 'plain') expect(numberOfLook(name), name).toBeGreaterThan(0);
  }
  // Each has a number of its own, and the first number that is left stands for no look.
  const numbers = NAMES_OF_LOOKS.map(numberOfLook);
  expect(numbers.toSorted((a, b) => a - b)).toEqual(numbers.map((_, at) => at));
  const code = piecesOfLooks().at(-1)?.code ?? '';
  expect(code.match(/case \d+:/g)).toHaveLength(NAMES_OF_LOOKS.length - 1);
});
