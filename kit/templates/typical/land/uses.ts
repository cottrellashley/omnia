import type { Pair } from '../../../../contract/places.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import type { Sharing } from './shared.ts';

/*
 * How much of the land round a place people farm and graze, and in which way, in some stretch of years.
 */

/** How people work the land round their villages, in some parts of the world and some years. */
export interface LandUse extends Sharing {
  readonly name: string;
  /** The parts of the world, as `settled.ts` names them. */
  readonly parts: readonly string[];
  readonly from?: number;
  readonly until?: number;
  /** It asks for no less warmth in the coldest month, and for no less and no more rain in a year, than this. */
  readonly climate?: { readonly coldest?: number; readonly rain?: readonly [least: number, most: number] };
  /** How often it is taken where others go as well. Left out for 1. */
  readonly often?: number;
  /** What grows there, each with its share of the fields. */
  readonly crops: readonly { readonly look: string; readonly share: number }[];
  /** Whether each field has its own crop, or all of a sector have the same one. */
  readonly goesBy: 'field' | 'sector';
  readonly grazed: string;
  /** What lies between two fields: so much of all bounds have it. */
  readonly between: readonly { readonly look: string; readonly wide: number; readonly share: number }[];
  readonly lane: { readonly look: string; readonly wide: number };
}

/** How the villages lie in some parts of the world, and in some years. */
export interface Villages {
  readonly parts: readonly string[];
  readonly from?: number;
  /** So many metres lie between two in the mean. */
  readonly apart: number;
  /** From 0, for a net of squares with a village in the middle of each, to 1, for no order at all. */
  readonly strays: number;
  /** How far the bounds of the land bend, from 0, for straight ones, on. */
  readonly bends: number;
  /** How far a village reaches, in metres. */
  readonly reach: readonly [least: number, most: number];
}

export interface LandRules {
  readonly uses: readonly LandUse[];
  readonly villages: readonly Villages[];
}

/**
 * What is told of the land under a piece of a globe, for a stretch of years. It comes from a map with cells a degree wide
 * or so, and says what the cells round that piece have. So whoever asks for a place between two pieces gets the same answer
 * in both.
 */
export interface LandHere {
  readonly years: readonly [from: number, until: number];
  /** Which of the rules for the villages goes for this piece, by its place in the list. */
  readonly villages: number;
  /** The cells of the map: how many go round the globe, the first column and the first row of these, and how many across. */
  readonly map: readonly [round: number, column: number, row: number, across: number];
  /** Row by row from the north: what each cell has. */
  readonly cells: readonly CellOfLand[];
}

/**
 * The shares of the good ground that are farmed and grazed, each at the start of the years and at their end, in parts of
 * 255. Then the uses that go there, by their place in the rules.
 */
export type CellOfLand = readonly [number, number, number, number, ...uses: number[]];

/** So many dates are looked at in such a stretch. Between two of them all goes evenly. */
export const DATES = 9;

/** What a place where a village may lie has, at each of the dates. */
export interface UsedRound {
  /** The share of its land that is farmed, and that is grazed. Both are 0 while nobody lives there. */
  readonly farmed: Float64Array;
  readonly grazed: Float64Array;
  /** How much more than enough of the ground round there is used for a village to be. It is there where this is over 0. */
  readonly settled: Float64Array;
  /** The uses that it has, one after the other. */
  readonly ways: readonly WayOfYears[];
}

export interface WayOfYears {
  readonly use: LandUse;
  /** Its place in the rules. */
  readonly which: number;
  readonly from: number;
  readonly until: number;
}

/** Where so much of all ground is used, there is a village at every place that one may lie at. */
const ALL_SETTLED = 0.35;
/** Ground that is grazed asks for fewer people than ground that is farmed. */
const GRAZING = 0.35;
/** A use comes to a village up to so many years before or after its usual one. So it takes a while to go round. */
const STRAYS = 60;

export function yearAt({ years: [from, until] }: Pick<LandHere, 'years'>, date: number): number {
  return from + (date / (DATES - 1)) * (until - from);
}

export function usedRound(here: LandHere, rules: LandRules, place: Pair, seed: number): UsedRound {
  const farmed = new Float64Array(DATES);
  const grazed = new Float64Array(DATES);
  const settled = new Float64Array(DATES);
  const round = cellsRound(here, place);
  const at = (which: number) => {
    return round.reduce((sum, [cell, share]) => sum + (share * (cell[which] as number)) / 255, 0);
  };
  const [fields, fieldsLater, grass, grassLater] = [at(0), at(1), at(2), at(3)];
  const chance = Math.max(0.02, thrown(seed, 31));
  for (let date = 0; date < DATES; date += 1) {
    const gone = date / (DATES - 1);
    const field = fields + gone * (fieldsLater - fields);
    const graze = grass + gone * (grassLater - grass);
    const many = Math.min(1, Math.sqrt((field + GRAZING * graze) / ALL_SETTLED));
    settled[date] = many - chance;
    if (many <= 0) continue;
    // Fewer villages than there might be share all that is used.
    const own = Math.min(1, field / many);
    farmed[date] = own;
    grazed[date] = Math.min(1 - own, graze / many);
  }
  // One of the cells has its say on how the land is worked, a near one more often than a far one.
  let left = thrown(seed, 32) * round.reduce((sum, [cell, share]) => sum + (cell.length > 4 ? share : 0), 0);
  const [cell] = round.find(([cell, share]) => {
    if (cell.length > 4) left -= share;
    return left < 0;
  }) ?? [undefined];
  return { farmed, grazed, settled, ways: waysOf(cell?.slice(4) ?? [], rules, seed) };
}

/**
 * Which use a village has in which years, out of those that go there. Every use has a number by chance there, and the
 * highest of those that are known at the time wins. So a new one takes over from others and never moves them about.
 */
function waysOf(there: readonly number[], { uses }: LandRules, seed: number): readonly WayOfYears[] {
  const strays = STRAYS * (2 * thrown(seed, 33) - 1);
  const all = there.map((which) => {
    const use = uses[which] as LandUse;
    const score = (use.often ?? 1) * thrown(seedIn(seed, 34), which);
    return {
      use,
      which,
      score,
      from: (use.from ?? -Infinity) + strays,
      until: (use.until ?? Infinity) + strays,
    };
  });
  const turns = [...new Set([-Infinity, ...all.flatMap(({ from, until }) => [from, until])])];
  turns.sort((one, other) => one - other);
  const ways: WayOfYears[] = [];
  for (const [at, from] of turns.entries()) {
    const until = turns[at + 1] ?? Infinity;
    if (from >= until) continue;
    const known = all.filter((one) => one.from <= from && one.until >= until);
    const [best] = known.sort((one, other) => other.score - one.score);
    if (!best) continue;
    const before = ways.at(-1);
    if (before?.which === best.which && before.until === from) ways[ways.length - 1] = { ...before, until };
    else ways.push({ use: best.use, which: best.which, from, until });
  }
  return ways;
}

/** The four cells whose middles lie round a place, with the share that each has of it. */
function cellsRound(
  { map: [round, column, row, across], cells }: LandHere,
  [longitude, latitude]: Pair,
): (readonly [CellOfLand, number])[] {
  const x = ((longitude + 180) / 360) * round - 0.5 - column;
  // Where the piece lies on both sides of the line that ends the map, its columns go on past that.
  const along = x < -round / 2 ? x + round : x > round / 2 ? x - round : x;
  const down = ((90 - latitude) / 360) * round - 0.5 - row;
  const [left, top] = [
    within(Math.floor(along), across - 2),
    within(Math.floor(down), cells.length / across - 2),
  ];
  const [u, v] = [Math.min(1, Math.max(0, along - left)), Math.min(1, Math.max(0, down - top))];
  const cell = (x: number, y: number) => cells[(top + y) * across + left + x] as CellOfLand;
  return [
    [cell(0, 0), (1 - u) * (1 - v)],
    [cell(1, 0), u * (1 - v)],
    [cell(0, 1), (1 - u) * v],
    [cell(1, 1), u * v],
  ];
}

function within(at: number, most: number): number {
  return Math.max(0, Math.min(most, at));
}

export interface Span {
  /** Left out where it was there before the years that are told of. */
  readonly from?: number;
  /** Left out where it is still there after them. */
  readonly until?: number;
}

/** The stretches in which a number is over 0. It is given at each date, and goes evenly from one to the next. */
export function whileOver(numbers: ArrayLike<number>, year: (date: number) => number): Span[] {
  const spans: Span[] = [];
  let open: Span | undefined = (numbers[0] as number) > 0 ? {} : undefined;
  for (let date = 1; date < numbers.length; date += 1) {
    const [before, now] = [numbers[date - 1] as number, numbers[date] as number];
    if (before > 0 === now > 0) continue;
    const crossed = year(date - 1 + before / (before - now));
    if (open) spans.push({ ...open, until: crossed });
    open = open ? undefined : { from: crossed };
  }
  if (open) spans.push(open);
  return spans;
}

/** What of a span lies in the years of a use. What goes on past all years that are told of has no end. */
export function cutTo(
  { from, until }: Span,
  years: Pick<WayOfYears, 'from' | 'until'>,
  all: LandHere['years'],
): Span[] {
  return spanOf(
    Math.max(from ?? -Infinity, years.from <= all[0] ? -Infinity : years.from),
    Math.min(until ?? Infinity, years.until >= all[1] ? Infinity : years.until),
  );
}

/** What of some spans is in none of some others. All are in order, and none of the others reaches out of the first. */
export function without(spans: readonly Span[], others: readonly Span[]): readonly Span[] {
  return spans.flatMap(({ from = -Infinity, until = Infinity }) => {
    const rest: Span[] = [];
    let start = from;
    for (const other of others) {
      const [first, last] = [other.from ?? -Infinity, other.until ?? Infinity];
      if (last <= start || first >= until) continue;
      rest.push(...spanOf(start, first));
      start = last;
    }
    rest.push(...spanOf(start, until));
    return rest;
  });
}

function spanOf(from: number, until: number): Span[] {
  if (from >= until) return [];
  return [{ ...(from > -Infinity && { from }), ...(until < Infinity && { until }) }];
}

/** How far a village reaches in the end, in metres. */
export function reachOf({ reach: [least, most] }: Villages, seed: number): number {
  const share = thrown(seed, 35);
  return least + share * share * (most - least);
}
