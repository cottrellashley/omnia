import { describe, expect, test } from 'vitest';
import { knowsOnly, numberOfMatter, piecesOfMatter } from '../../../kit/looks/matter/matter.ts';

/*
 * The looks of matter. A pipeline is told as it is built which of them it knows, as the bits of two numbers. The shader asks
 * for its bit before it takes a look up, so the two have to agree on whose bit is whose.
 */

const CODE = piecesOfMatter()
  .map(({ code }) => code)
  .join('\n');
/** Each look in the shader, with the number and the bit that it asks for. */
const ASKED = [...CODE.matchAll(/case (\w+): \{ if \(\((\w+) & (\d+)u\) != 0\) \{ return (\w+)\(/g)].map(
  ([, upper, number, bit, look]) => ({ upper, number: number as string, bit: BigInt(bit ?? 0), look }),
);

/** The looks that the shader takes up where it was built with these numbers. */
function takenUp(numbers: Readonly<Record<string, number>>): (string | undefined)[] {
  return ASKED.filter(({ number, bit }) => (BigInt(numbers[number] as number) & bit) !== 0n).map(
    ({ look }) => look,
  );
}

describe('a pipeline that was told of some looks', () => {
  test('takes up each of them, and no other', () => {
    expect(ASKED.length).toBeGreaterThan(32);
    for (const { upper, look } of ASKED) {
      expect(upper).toBe(look?.toUpperCase());
      expect(takenUp(knowsOnly([look]))).toEqual([look]);
    }
    const every = ASKED.map(({ look }) => look);
    expect(takenUp(knowsOnly(every))).toEqual(every);
    const some = every.filter((_, nth) => nth % 3 === 1);
    expect(takenUp(knowsOnly(some))).toEqual(some);
  });

  test('takes up none where a stuff names none, or one that the kit lacks', () => {
    expect(takenUp(knowsOnly([]))).toEqual([]);
    expect(takenUp(knowsOnly([undefined, 'plain', 'a look that nobody has made']))).toEqual([]);
  });

  test('knows more looks than one number has bits for', () => {
    const last = ASKED.at(-1)?.look;
    expect(numberOfMatter(last)).toBeGreaterThan(31);
    expect(Object.values(knowsOnly([last])).filter((number) => number !== 0)).toHaveLength(1);
  });
});
