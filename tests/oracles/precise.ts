/** An exact fraction, of whole numbers of any size. */
export interface Fraction {
  readonly over: bigint;
  /** More than 0. */
  readonly under: bigint;
}

export const NOTHING: Fraction = { over: 0n, under: 1n };

/** An ordinary number, as the exact fraction that it is. */
export function exactly(number: number): Fraction {
  let [over, under] = [number, 1n];
  for (; !Number.isInteger(over); under *= 2n) over *= 2;
  return { over: BigInt(over), under };
}

export function plus(a: Fraction, b: Fraction): Fraction {
  return { over: a.over * b.under + b.over * a.under, under: a.under * b.under };
}

export function minus(a: Fraction, b: Fraction): Fraction {
  return plus(a, { over: -b.over, under: b.under });
}

export function times(a: Fraction, b: Fraction): Fraction {
  return { over: a.over * b.over, under: a.under * b.under };
}

/**
 * A number with 272 binary digits after the point, held as a whole count of the last of them. That is more than 80
 * digits as we write them. The block spans 62 powers of ten, so a place at one end of it is still held far finer than
 * the smallest thing at the other.
 */
export type Precise = bigint;

const DIGITS = 272n;
export const ONE: Precise = 1n << DIGITS;

export function precise({ over, under }: Fraction): Precise {
  return (over * ONE) / under;
}

export function multiply(a: Precise, b: Precise): Precise {
  return (a * b) >> DIGITS;
}

export function divide(a: Precise, b: Precise): Precise {
  return (a * ONE) / b;
}

/** The square root, by the rule of Heron: a number and what it goes into the square lie on both sides of the root. */
export function root(square: Precise): Precise {
  if (square <= 0n) return 0n;
  let near = precise(exactly(Math.sqrt(toNumber(square))));
  // An ordinary number has 15 digits that are right, and each step doubles them.
  for (let right = 15; right < 100; right *= 2) near = (near + divide(square, near)) / 2n;
  return near;
}

/** The nearest ordinary number. The whole count is rounded once, and halving it afterwards takes no digit away. */
export function toNumber(number: Precise): number {
  return Number(number) / 2 ** Number(DIGITS);
}

/** The angle whose tangent is one over a whole number: 1/n - 1/3n³ + 1/5n⁵ and so on. */
function smallAngle(n: bigint): Precise {
  let [sum, power] = [0n, ONE / n];
  for (let k = 0n; power !== 0n; k += 1n) {
    sum += (k % 2n === 0n ? power : -power) / (2n * k + 1n);
    power /= n * n;
  }
  return sum;
}

/** By the formula of Machin, from 1706. */
export const PI: Precise = 4n * (4n * smallAngle(5n) - smallAngle(239n));

/** Where an angle lies on a circle whose radius is 1. */
export interface OnCircle {
  readonly sine: Precise;
  readonly cosine: Precise;
}

/** The sine and the cosine of an angle, which is given in whole turns. They are summed term by term. */
export function onCircle({ over, under }: Fraction): OnCircle {
  const angle = (2n * PI * (over % under)) / under;
  let [sine, cosine] = [0n, 0n];
  let term = ONE;
  // The terms are 1, a, a²/2, a³/6 and so on. They go to the cosine and the sine by turns, two added and two taken away.
  for (let k = 0n; term !== 0n; k += 1n) {
    const signed = k % 4n < 2n ? term : -term;
    if (k % 2n === 0n) cosine += signed;
    else sine += signed;
    term = multiply(term, angle) / (k + 1n);
  }
  return { sine, cosine };
}

/** So many times a logarithm is halved before it is summed. It is then so small that a few terms are enough. */
const HALVED = 40n;

/**
 * The natural logarithm of a number that is more than 0. Each root of the number halves it. What is left of the number
 * lies close to 1, and there it is 2 (z + z³/3 + z⁵/5 and so on), where z is the number less 1 over the number and 1.
 */
export function logarithm(number: Precise): Precise {
  let near = number;
  for (let halved = 0n; halved < HALVED; halved += 1n) near = root(near);
  const z = divide(near - ONE, near + ONE);
  let sum = 0n;
  for (let [k, power] = [1n, z]; power !== 0n; k += 2n) {
    sum += power / k;
    power = multiply(multiply(power, z), z);
  }
  return 2n * sum * 2n ** HALVED;
}

/** The number that has this natural logarithm. For so small a one it is 1 + x + x²/2 + x³/6 and so on. */
export function raised(logarithm: Precise): Precise {
  const x = logarithm / 2n ** HALVED;
  let number = 0n;
  for (let [k, term] = [1n, ONE]; term !== 0n; k += 1n) {
    number += term;
    term = multiply(term, x) / k;
  }
  for (let halved = 0n; halved < HALVED; halved += 1n) number = multiply(number, number);
  return number;
}
