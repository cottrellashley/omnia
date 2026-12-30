import { type Crowd, crowdOf, type Fall } from './crowds.ts';
import { type Law, lawOf, type Measures, measured, type Numbers, placeOf } from './laws.ts';
import type { Point } from './places.ts';
import { seedIn, thrown } from './seeds.ts';
import { radiusOf } from './spreads.ts';
import type { Swarm } from './swarms.ts';
import { toNanoseconds } from './time/dates.ts';
import { gathered, shinesInWeb } from './webs.ts';

/*
 * Where each member of a swarm lies, and how great it is, by the rule of its recipe.
 *
 * A swarm is cut up in three ways:
 *
 * - by how far out its members lie, into bands, where they do not go round as one piece. All in a band go round together;
 * - by how great they are, into levels. The first holds the greatest, and each has eight times as many as the one before;
 * - by where they lie, into cells. Each cell of a level lies over eight of the next, and all of them hold equally many.
 *
 * So whoever wants to see the stars of one place makes those of a few cells, and never counts through all the others.
 */

/** What of a swarm its members follow from. */
export type Rule = Pick<Swarm, 'seed' | 'count' | 'greatest' | 'each' | 'spread' | 'rounds'>;

/** How many members a cell holds. Those of the last level hold fewer. */
export const IN_CELL = 512;

/** Into how many bands a swarm is cut that does not go round as one piece. */
const BANDS = 32;

export interface Cell {
  readonly level: number;
  readonly band: number;
  /** What its members and the cells under it are thrown from. */
  readonly seed: number;
  /** Between which of the three numbers it lies. */
  readonly from: Numbers;
  readonly to: Numbers;
  /** What these numbers stand for. */
  readonly low: Measures;
  readonly high: Measures;
}

export interface Member {
  /** How many there are that are greater. */
  readonly rank: number;
  /** Its place on day 0 of the calendar, along the axes of the thing and in shares of the radius of the spread. */
  readonly place: Point;
  /** From 0 to 1: where between the two ends of the colours it lies, and at which share of them there it comes. */
  readonly colour: number;
  readonly comes: number;
  /** The share of its light that it gives. That is less than all of it only in the emptier places of a web. */
  readonly gives: number;
}

/** How a swarm is cut up. Of a web, all candidates count. They fill the cube round it, and those outside of the ball go. */
export interface Cut extends Crowd {
  readonly law: Law;
  readonly bands: number;
}

export function cutOf(rule: Rule): Cut {
  const { spread, rounds } = rule;
  const law = lawOf(spread);
  const bands = rounds && rounds.way !== 'as one piece' ? BANDS : 1;
  const { count, greatest } = crowdOf(rule);
  const candidates = law.sort === 'web' ? CUBE_ROUND_BALL : 1;
  return { law, bands, count: count * candidates, greatest: greatest * candidates };
}

/**
 * How long one round of each band takes, in whole nanoseconds. It is the time that the rule gives for the distance that
 * half of the band lies within. What does not go round has none.
 */
export function periodsOf(rule: Rule): readonly bigint[] {
  const { rounds, spread } = rule;
  if (!rounds) return [];
  const { way, radius = 1 } = rounds;
  const period = toNanoseconds(rounds.period);
  if (way === 'as one piece') return [period];
  const { law, bands } = cutOf(rule);
  return Array.from({ length: bands }, (_, band) => {
    const further = (measured(law, 0, (band + 0.5) / bands) * radiusOf(spread)) / radius;
    // Products and square roots alone, so every machine comes to the same nanosecond.
    const longer = way === 'at one speed' ? further : further * Math.sqrt(further);
    return BigInt(Math.max(1, Math.round(Number(period) * longer)));
  });
}

const CUBE_ROUND_BALL = 6 / Math.PI;

/** How many members are greater than all those of a level. */
export function greaterThan({ bands }: Pick<Cut, 'bands'>, level: number): number {
  return (bands * IN_CELL * (8 ** level - 1)) / 7;
}

/** The cells of the first level: one for each band. */
export function firstCells({ seed }: Rule, { law, bands }: Cut): readonly Cell[] {
  return Array.from({ length: bands }, (_, band) => {
    const [from, to]: [Numbers, Numbers] = [
      [band / bands, 0, 0],
      [(band + 1) / bands, 1, 1],
    ];
    const [low, high] = [from, to].map((ends) => {
      return ends.map((end, which) => measured(law, which as 0 | 1 | 2, end)) as unknown as Measures;
    }) as [Measures, Measures];
    return { level: 0, band, seed: seedIn(seed, band), from, to, low, high };
  });
}

/** The eight cells of the next level that lie under one: it is halved three times, always across its longest side. */
export function cellsUnder(law: Law, cell: Cell): readonly Cell[] {
  const eight = [cell].flatMap((one) => halved(law, one)).flatMap((one) => halved(law, one));
  return eight
    .flatMap((one) => halved(law, one))
    .map((one, at) => ({ ...one, level: cell.level + 1, seed: seedIn(cell.seed, at) }));
}

function halved(law: Law, cell: Cell): readonly [Cell, Cell] {
  const which = longestOf(law, cell);
  const { from, to, low, high } = cell;
  const middle = (from[which] + to[which]) / 2;
  const measure = measured(law, which, middle);
  return [
    { ...cell, to: withThe(to, which, middle), high: withThe(high, which, measure) },
    { ...cell, from: withThe(from, which, middle), low: withThe(low, which, measure) },
  ];
}

function withThe(all: Numbers, which: 0 | 1 | 2, number: number): Numbers {
  const [out, round, across] = all;
  if (which === 0) return [number, round, across];
  return which === 1 ? [out, number, across] : [out, round, number];
}

/** Along which of the three numbers a cell is longest, by its sides in the middle. */
function longestOf({ sort }: Law, { low, high }: Cell): 0 | 1 | 2 {
  let [out, round, across] = [high[0] - low[0], high[1] - low[1], high[2] - low[2]];
  if (sort !== 'web') round *= Math.PI * (low[0] + high[0]);
  if (sort === 'ball') {
    const level = Math.sqrt(1 - ((low[2] + high[2]) / 2) ** 2);
    round *= level;
    across *= (low[0] + high[0]) / 2 / level;
  }
  if (out >= round && out >= across) return 0;
  return round >= across ? 1 : 2;
}

/** How many numbers are thrown for each member, and which is for what. The first ones are for the cells under a cell. */
const THROWS = 16;
const [OUT, ROUND, ACROSS, RANK, COLOUR, COMES, WHERE_TO, BEHIND] = [0, 1, 2, 3, 4, 5, 6, 7];

/** All members of a cell, from the greatest on. */
export function membersOf({ seed }: Rule, cut: Cut, cell: Cell, gathering = 1): readonly Member[] {
  const { law } = cut;
  const [first, next] = [greaterThan(cut, cell.level), greaterThan(cut, cell.level + 1)];
  const members: Member[] = [];
  for (let at = 0; at < IN_CELL; at += 1) {
    const throwOf = (which: number) => thrown(cell.seed, THROWS * (at + 1) + which);
    // Each member of a cell has a strip of the ranks of its level to itself, so that they come in order.
    const strip = (next - first) / IN_CELL;
    const rank = first + at * strip + Math.floor(throwOf(RANK) * strip);
    if (rank >= cut.count) break;
    const numbers = [OUT, ROUND, ACROSS].map((which) => {
      const [from, to] = [cell.from[which] as number, cell.to[which] as number];
      return measured(law, which as 0 | 1 | 2, from + throwOf(which) * (to - from));
    }) as unknown as Measures;
    const [start, comes] = [placeOf(law, numbers), throwOf(COMES)];
    if (law.sort !== 'web') {
      members.push({ rank, place: start, colour: throwOf(COLOUR), comes, gives: 1 });
      continue;
    }
    const come = gathered(law, seed, start, [throwOf(WHERE_TO), throwOf(BEHIND)], gathering);
    const { place } = come;
    if (place[0] ** 2 + place[1] ** 2 + place[2] ** 2 > 1) continue;
    members.push({ rank, place, comes, ...shinesInWeb(come, [throwOf(WHERE_TO), throwOf(COLOUR)]) });
  }
  return members;
}

/** How much of something a member has that so many others are greater than. */
export function amountAt({ most, greatest, power }: Fall, rank: number): number {
  return most * (1 + rank / greatest) ** power;
}

/** The other way round: how many of all have more than some amount. */
export function howManyOver({ least, most, count, greatest, power }: Fall, amount: number): number {
  if (amount >= most) return 0;
  if (amount <= least) return count;
  return greatest * ((amount / most) ** (1 / power) - 1);
}
