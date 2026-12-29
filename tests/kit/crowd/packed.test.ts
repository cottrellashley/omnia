import { describe, expect, test } from 'vitest';
import { shapeAt } from '../../../kit/templates/cover/packed.ts';
import { bytesOfStretch, bytesOfTrees, someOfCrowdAt } from '../../../kit/templates/crowd/packed.ts';
import { randomWholes } from '../../random.ts';
import { someLow, someStretch, someTrees } from './some.ts';

/* What is on the ground by the many, as it lies on a page. */

const random = randomWholes(18n);
const packed = Array.from({ length: 1000 }, (_, at) => {
  if (at % 2 === 0) {
    const some = at % 8 === 0 ? someLow(random) : someTrees(random);
    return { some, bytes: bytesOfTrees(some) };
  }
  const some = someStretch(random);
  return { some, bytes: bytesOfStretch(some) };
});

describe('some of a crowd as bytes', () => {
  test('come back as they were', () => {
    for (const { some, bytes } of packed) expect(someOfCrowdAt(bytes, 0)).toEqual(some);
  });

  test('stand one after the other, and are known from buildings and cover', () => {
    const page = Uint8Array.from(packed.flatMap(({ bytes }) => [...bytes]));
    let at = 0;
    for (const { some, bytes } of packed) {
      expect(shapeAt(page, at)).toEqual({ isCover: false, isCrowd: true, next: at + bytes.length });
      expect(someOfCrowdAt(page, at)).toEqual(some);
      at += bytes.length;
    }
    expect(at).toBe(page.length);
  });

  test('take a tree in a few bytes', () => {
    const trees = packed.flatMap(({ some, bytes }) =>
      'files' in some ? [] : [{ many: some.length, bytes }],
    );
    const [many, bytes] = trees.reduce(
      ([many, sum], one) => [many + one.many, sum + one.bytes.length] as const,
      [0, 0] as readonly [number, number],
    );
    expect(bytes / many).toBeLessThan(9);
  });

  test('are refused where a page ends too early, and nobody reads on for ever', () => {
    for (const { bytes } of packed.slice(0, 200)) {
      for (const length of [0, 1, 2, Math.floor(bytes.length / 2), bytes.length - 1]) {
        expect(() => someOfCrowdAt(bytes.subarray(0, length), 0)).toThrow(
          'goes on beyond the end of its page',
        );
      }
    }
  });
});
