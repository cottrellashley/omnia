import type { Range } from './amounts.ts';
import { exponential, logarithmPast1 } from './powers.ts';
import type { Swarm } from './swarms.ts';

/*
 * How much of something each of a great many has, and how much all of them have together.
 *
 * The greatest has the most of it, and the last one the least. A member that only a few of the greatest come before has
 * nearly as much. From there on, each halving holds so many times more members than the one before. The cook adds up the
 * light of a swarm with this, so it is made of sums that come out the same on every machine.
 */

/** How many of something there are, and how many of those are about as great as the greatest. */
export interface Crowd {
  readonly count: number;
  readonly greatest: number;
}

export function crowdOf({ count, greatest = 1 }: Pick<Swarm, 'count' | 'greatest'>): Crowd {
  return { count, greatest };
}

/** How an amount falls from the greatest of a crowd to the last. */
export interface Fall extends Crowd, Range {
  /** A member that `rank` others are greater than has `most`, times 1 + rank / greatest to this power. It is 0 or less. */
  readonly power: number;
}

export function fallOf({ least, most }: Range, { count, greatest }: Crowd): Fall {
  const times = logarithmPast1((count - 1) / greatest);
  return { least, most, count, greatest, power: -logarithmPast1(most / least - 1) / times };
}

/** So many of the greatest are added up one by one. From there on the sum goes as smoothly as the surface under a line. */
const ONE_BY_ONE = 64;

/** How much of it all of them have together. */
export function amountOfAll({ most, count, greatest, power }: Fall): number {
  const at = (rank: number) => exponential(power * logarithmPast1(rank / greatest));
  const [last, first] = [count - 1, Math.min(count - 1, ONE_BY_ONE)];
  let sum = 0;
  for (let rank = first; rank >= 0; rank -= 1) sum += at(rank);
  if (first === last) return most * sum;
  const further = logarithmPast1((last - first) / (greatest + first));
  const under = (greatest + first) * at(first) * further * meanOfPowers((1 + power) * further);
  const steepness = (rank: number) => (power * at(rank)) / (greatest + rank);
  // The rule of Euler and Maclaurin, as far as its second term. The first of these ranks is in the sum already.
  return most * (sum + under + (at(last) - at(first)) / 2 + (steepness(last) - steepness(first)) / 12);
}

/** The mean of e to every power between 0 and this one. */
function meanOfPowers(most: number): number {
  if (Math.abs(most) > 1e-3) return (exponential(most) - 1) / most;
  return 1 + most / 2 + (most * most) / 6;
}
