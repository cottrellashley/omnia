/*
 * Logarithms and powers that come out the same on every machine.
 *
 * `Math.log` and `Math.pow` only have to come close to the true answer. A check that leaned on them could refuse a recipe
 * on one machine and pass it on another. Every machine rounds a sum, a product and a quotient alike, and nothing else is
 * used here.
 */

/**
 * The natural logarithm of 1 and so much more, which is never less than nothing. It keeps all of its digits where that is
 * next to nothing, as it is between two dates that lie seconds apart after billions of years.
 */
export function logarithmPast1(more: number): number {
  let [rest, doublings] = [more, 0];
  // Each time that 1 and the rest are halved, the logarithm of 2 comes off. What has no end has no logarithm.
  for (; rest > 0.5 && rest < Number.POSITIVE_INFINITY; rest = (rest - 1) / 2) doublings += 1;
  const part = rest / (2 + rest);
  const square = part * part;
  let sum = 0;
  for (let piece = 23; piece > 0; piece -= 2) sum = 1 / piece + square * sum;
  return doublings * Math.LN2 + 2 * part * sum;
}

/** The number that has this natural logarithm. */
export function exponential(logarithm: number): number {
  const doublings = Math.round(logarithm / Math.LN2);
  const rest = logarithm - doublings * Math.LN2;
  let sum = 1;
  for (let piece = 15; piece > 0; piece -= 1) sum = 1 + (rest / piece) * sum;
  return 2 ** doublings * sum;
}
