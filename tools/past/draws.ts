import { exponential, logarithmPast1 } from '../../contract/powers.ts';
import { thrown } from '../../contract/seeds.ts';
import type { Known, Span } from './facts.ts';

/*
 * Whatever the facts leave open is drawn, and each draw comes from the id of what it is for. So the same facts give the
 * same past on every machine and in any order, and one house more on one street changes nothing on another.
 */

/** A whole number out of the letters of an id. */
export function numberOf(id: string): number {
  let mixed = 2_166_136_261;
  for (let at = 0; at < id.length; at += 1) mixed = Math.imul(mixed ^ id.charCodeAt(at), 16_777_619);
  return mixed >>> 0;
}

/** One of the many numbers from 0 up to 1 that belong to something. */
export const draw = thrown;

export function between([least, most]: Span, chance: number): number {
  return least + (most - least) * chance;
}

/** After how many years something ends, where every `half` years half of its sort does. */
export function lasting(half: number, chance: number): number {
  return (half * logarithmPast1(chance / (1 - chance))) / Math.LN2;
}

/** The year by which a share of some things was there, where it is known how many out of a hundred were by which year. */
export function yearBy(known: Known, share: number): number {
  const [year, much] = known.find(([, many]) => many >= share * 100) ?? (known.at(-1) as Known[number]);
  const [since, before] = known.findLast(([, many]) => many < share * 100) ?? [year, 0];
  return much > before ? since + ((year - since) * (share * 100 - before)) / (much - before) : year;
}

/** What holds from a year on: the last amount that began before it. */
export function heldIn(known: Known, year: number): number {
  const at = known.findLastIndex(([since]) => since <= year);
  return (known[Math.max(0, at)] as Known[number])[1];
}

/** An amount at any date. Use an even share each year, or an even amount where either count is zero. */
export function amountAt(known: Known, year: number): number {
  const at = known.findIndex(([date]) => date >= year);
  if (at < 0) return (known.at(-1) as Known[number])[1];
  const [late, much] = known[at] as Known[number];
  if (at === 0) return much;
  const [early, little] = known[at - 1] as Known[number];
  const share = (year - early) / (late - early);
  if (little === 0 || much === 0) return little + (much - little) * share;
  const times = much >= little ? logarithmPast1(much / little - 1) : 0 - logarithmPast1(little / much - 1);
  return little * exponential(share * times);
}

/** A number from 0 to 1 for every place, which goes over smoothly into those beside it. */
export function smooth(x: number, y: number, across: number, which: number): number {
  const [u, v] = [x / across, y / across];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [eased(u - i), eased(v - j)];
  const corner = (right: number, up: number) =>
    draw(Math.imul(i + right + 32_768, 65_536) + (j + up + 32_768), which);
  const low = corner(0, 0) * (1 - a) + corner(1, 0) * a;
  const high = corner(0, 1) * (1 - a) + corner(1, 1) * a;
  return low * (1 - b) + high * b;
}

function eased(share: number): number {
  return share * share * (3 - 2 * share);
}
