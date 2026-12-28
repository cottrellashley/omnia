import type { Range } from './amounts.ts';
import { type Law, lawOf, type Measures, measured, type Numbers, placeOf } from './laws.ts';
import type { Point } from './places.ts';
import { seedIn, thrown } from './seeds.ts';
import type { Swarm } from './swarms.ts';
import { gathered } from './webs.ts';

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
}

/** How many of something there are, and how many of those are about as great as the greatest. */
export interface Crowd {
  readonly count: number;
  readonly greatest: number;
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

export function crowdOf({ count, greatest = 1 }: Rule): Crowd {
  return { count, greatest };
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
export function membersOf({ seed }: Rule, cut: Cut, cell: Cell): readonly Member[] {
  const { law } = cut;
  const [first, next] = [greaterThan(cut, cell.level), greaterThan(cut, cell.level + 1)];
  const members: Member[] = [];
  for (let at = 0; at < IN_CELL; at += 1) {
    const throwOf = (which: number) => thrown(cell.seed, THROWS * (at + 1) + which);
    // Each member of a cell has a strip of the ranks of its level to itself, so that they come in order.
    const rank = first + ((at + throwOf(RANK)) / IN_CELL) * (next - first);
    if (rank >= cut.count) break;
    const numbers = [OUT, ROUND, ACROSS].map((which) => {
      const [from, to] = [cell.from[which] as number, cell.to[which] as number];
      return measured(law, which as 0 | 1 | 2, from + throwOf(which) * (to - from));
    }) as unknown as Measures;
    let place = placeOf(law, numbers);
    if (law.sort === 'web') place = gathered(law, seed, place, [throwOf(WHERE_TO), throwOf(BEHIND)]);
    if (law.sort === 'web' && place[0] ** 2 + place[1] ** 2 + place[2] ** 2 > 1) continue;
    members.push({ rank, place, colour: throwOf(COLOUR), comes: throwOf(COMES) });
  }
  return members;
}

/**
 * How much of something a member has, by how many there are that are greater: the most of it for the first, and the least
 * for the last. As long as only a few of the greatest come before it, it has nearly as much. From there on, each halving
 * holds so many times more members than the one before.
 */
export function amountAt({ least, most }: Range, crowd: Crowd, rank: number): number {
  return most * (least / most) ** (Math.log(1 + rank / crowd.greatest) / Math.log(timesTheGreatest(crowd)));
}

/** The other way round: how many of all members have more than some amount. */
export function howManyOver({ least, most }: Range, crowd: Crowd, amount: number): number {
  if (amount >= most) return 0;
  if (amount <= least) return crowd.count;
  return crowd.greatest * (timesTheGreatest(crowd) ** (Math.log(amount / most) / Math.log(least / most)) - 1);
}

/** How much of it all members have together. */
export function amountOfAll({ least, most }: Range, crowd: Crowd): number {
  const { falls, times } = fallOf({ least, most }, crowd);
  return (most * crowd.greatest * (times ** (1 + falls) - 1)) / (1 + falls);
}

/** How many times as many there are as the greatest, but for the first of all. */
function timesTheGreatest({ count, greatest }: Crowd): number {
  return 1 + (count - 1) / greatest;
}

/** How an amount falls from the greatest member to the least: by a power of how many times the greatest come before it. */
export interface Fall {
  readonly falls: number;
  /** How many times the greatest there are in all. */
  readonly times: number;
}

export function fallOf({ least, most }: Range, crowd: Crowd): Fall {
  const times = timesTheGreatest(crowd);
  const falls = Math.log(least / most) / Math.log(times);
  // Where it falls just as fast as their number grows, their sum would need a logarithm. So it is kept a little off that.
  return { falls: Math.abs(1 + falls) < 0.01 ? -1.01 : falls, times };
}
