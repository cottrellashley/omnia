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
 * A number with 80 digits after the point, held as a whole count of the last of them. The block spans 62 powers of ten,
 * so a place at one end of it is still held far finer than the smallest thing at the other.
 */
export type Precise = bigint;

export const ONE: Precise = 10n ** 80n;

export function precise({ over, under }: Fraction): Precise {
  return (over * ONE) / under;
}

export function multiply(a: Precise, b: Precise): Precise {
  return (a * b) / ONE;
}

export function divide(a: Precise, b: Precise): Precise {
  return (a * ONE) / b;
}

/** The square root, by halving the distance between a number that is too small and one that is too large. */
export function root(square: Precise): Precise {
  let [low, high] = [0n, square + ONE];
  while (high - low > 1n) {
    const middle = (low + high) / 2n;
    if (middle * middle > square * ONE) high = middle;
    else low = middle;
  }
  return low;
}

/** The nearest ordinary number. It is read from the digits, so it is rounded only once. */
export function toNumber(number: Precise): number {
  return Number(`${number}e-80`);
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
