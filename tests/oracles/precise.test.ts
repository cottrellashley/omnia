import { expect, test } from 'vitest';
import { randomWholes } from '../random.ts';
import {
  divide,
  exactly,
  logarithm,
  multiply,
  ONE,
  onCircle,
  PI,
  type Precise,
  precise,
  raised,
  root,
  toNumber,
} from './precise.ts';

/** The first 60 digits after the point. A number holds some 80, and the last of them are lost to rounding. */
function digits(number: Precise): string {
  const [whole, rest] = [number / ONE, number % ONE];
  return `${whole}.${String((rest * 10n ** 60n) / ONE).padStart(60, '0')}`;
}

test('pi and the root of 2 have the digits that are printed in books', () => {
  expect(digits(PI)).toBe('3.141592653589793238462643383279502884197169399375105820974944');
  expect(digits(root(2n * ONE))).toBe('1.414213562373095048801688724209698078569671875376948073176679');
  expect(root(0n)).toBe(0n);
});

test('a decimal number is taken as the exact fraction that it is', () => {
  expect(exactly(0.1)).toEqual({ over: 3602879701896397n, under: 36028797018963968n });
  expect(exactly(-2.75)).toEqual({ over: -11n, under: 4n });
  // The ordinary number nearest to 10²³ is a little less.
  expect(exactly(1e23)).toEqual({ over: 99999999999999991611392n, under: 1n });
  for (const number of [900, -0.1, 1.496e11, 8.8e26]) expect(toNumber(precise(exactly(number)))).toBe(number);
});

test('the quarters, the eighth and the twelfth of a circle are where they should be', () => {
  const at = (over: bigint, under: bigint) => {
    const { sine, cosine } = onCircle({ over, under });
    return [cosine, sine].map((length) => toNumber((length / 10n ** 20n) * 10n ** 20n));
  };
  expect(at(0n, 1n)).toEqual([1, 0]);
  expect(at(1n, 4n)).toEqual([0, 1]);
  expect(at(1n, 2n)).toEqual([-1, 0]);
  expect(at(-1n, 4n)).toEqual([0, -1]);
  expect(at(1n, 8n)).toEqual([Math.SQRT1_2, Math.SQRT1_2]);
  expect(at(1n, 12n)[1]).toBe(0.5);
});

test('every point of a circle lies one radius from its middle, and whole turns change nothing', () => {
  const random = randomWholes(1n);
  for (let i = 0; i < 100; i += 1) {
    const [over, under] = [BigInt(random(-1e9, 1e9)), 1_000_000_007n];
    const { sine, cosine } = onCircle({ over, under });
    expect(toNumber(multiply(sine, sine) + multiply(cosine, cosine) - ONE)).toBeCloseTo(0, 75);
    expect(toNumber(onCircle({ over: over + 5n * under, under }).sine - sine)).toBeCloseTo(0, 75);
    expect(toNumber(sine)).toBeCloseTo(Math.sin((2 * Math.PI * Number(over)) / Number(under)), 14);
  }
});

test('the logarithms of 2 and 10, and the number e, have the digits that are printed in books', () => {
  expect(digits(logarithm(2n * ONE))).toBe('0.693147180559945309417232121458176568075500134360255254120680');
  expect(digits(logarithm(10n * ONE))).toBe('2.302585092994045684017991454684364207601101488628772976033327');
  expect(digits(raised(ONE))).toBe('2.718281828459045235360287471352662497757247093699959574966967');
  expect([logarithm(ONE), raised(0n)]).toEqual([0n, ONE]);
});

test('a logarithm leads back to its number, and that of two numbers multiplied is the sum of theirs', () => {
  const random = randomWholes(2n);
  const some = () => precise({ over: BigInt(random(1, 1e9)), under: BigInt(random(1, 1e9)) });
  for (let round = 0; round < 50; round += 1) {
    const [one, other] = [some(), some()];
    expect(toNumber(divide(raised(logarithm(one)), one) - ONE)).toBeCloseTo(0, 60);
    const apart = logarithm(multiply(one, other)) - logarithm(one) - logarithm(other);
    expect(toNumber(apart)).toBeCloseTo(0, 60);
    expect(toNumber(logarithm(one))).toBeCloseTo(Math.log(toNumber(one)), 13);
  }
});
