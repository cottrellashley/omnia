import type { Offset } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import { inSeconds, SECONDS_A_DAY } from '../../../../contract/time/dates.ts';
import { type TypicalHouse, VILLAGE } from '../../../../contract/towns.ts';
import type { Block, PartOfQuarter, Quarter } from './plan.ts';
import {
  type Days,
  HARDLY,
  isIn,
  oftenOn,
  oneOf,
  reachOn,
  type Suited,
  type Town,
  whenWithin,
} from './town.ts';

/*
 * The plots of a block, and which house stands on each of them on which days.
 *
 * A plot is built on once the town has come there. From then on it has one house after another, for as long as the town
 * reaches so far. The days on which a house can make room for the next are fixed for each plot. So what stands there on a
 * date is found by going back a few of those days, and nobody has to begin with the first house of all.
 */

/** A piece of a block with its front on a street. */
export interface Plot extends PartOfQuarter {
  readonly seed: number;
  /** Whether its front lies at the lower of its two shares across the blocks. */
  readonly isFrontLow: boolean;
  /** How long its front is and how far it goes back from there, in metres. */
  readonly wide: number;
  readonly deep: number;
  /** How far the town has to reach to come there, and how far for the plot to be built on. */
  readonly far: number;
  readonly needs: number;
}

/** A house and the days on which it stands. */
export interface HouseOnDays extends Days {
  readonly of: TypicalHouse;
  /** All that is by chance about this one house follows from this. */
  readonly seed: number;
  /** How far the town reached when it was built, in metres. */
  readonly reach: number;
}

/** The seeds of the parts of a block. */
const [ROW, LINES] = [1, 2] as const;
/** The seeds of the parts of a plot. */
const [FULL, WAITS, PHASE, NEXT] = [1, 2, 3, 4] as const;
/** The seeds of the parts of one house. */
const [RENEWED, WHICH] = [1, 2] as const;

/** Two rows of plots lie back to back where each of them can go back so far, in metres. */
const LEAST_DEEP = 9;
/** A line between two plots strays by so much of a plot at most. */
const LINES_STRAY = 0.16;

/** A row of plots along one side of a block. Each plot of it is worked out when somebody asks for it. */
export interface RowOfPlots {
  readonly many: number;
  /** How far it is along the row and from its fronts to its backs, in metres. */
  readonly long: number;
  readonly deep: number;
  readonly plotAt: (at: number) => Plot;
}

/** The plots of a block, row by row, each from one side to the other. */
export function plotsOf(town: Town, quarter: Quarter, block: Block): readonly (readonly Plot[])[] {
  return rowsOf(town, quarter, block).map(({ many, plotAt }) =>
    Array.from({ length: many }, (_, at) => plotAt(at)),
  );
}

/** The rows of plots of a block: one, or two that lie back to back. */
export function rowsOf(town: Town, quarter: Quarter, block: Block): readonly RowOfPlots[] {
  const { plan, long, wide, placeOf } = quarter;
  const {
    seed,
    along: [left, right],
    across: [low, high],
  } = block;
  const [length, deep] = [(right - left) * long, (high - low) * wide];
  if (length < plan.plots.least / 2 || deep < LEAST_DEEP / 2) return [];
  const rows = deep >= 2 * LEAST_DEEP ? 2 : 1;
  return Array.from({ length: rows }, (_, row): RowOfPlots => {
    const own = seedIn(seedIn(seed, ROW), row);
    const usual = plan.plots.least + (plan.plots.most - plan.plots.least) * thrown(own, 0);
    const many = Math.max(1, Math.round(length / usual));
    const lineAt = (at: number) => {
      const strays = at === 0 || at === many ? 0 : LINES_STRAY * (2 * thrown(seedIn(own, LINES), at) - 1);
      return left + ((at + strays) / many) * (right - left);
    };
    const across = [low + (row / rows) * (high - low), low + ((row + 1) / rows) * (high - low)] as const;
    return {
      many,
      long: length,
      deep: deep / rows,
      plotAt(at) {
        const along = [lineAt(at), lineAt(at + 1)] as const;
        const seedOfPlot = seedIn(own, FIRST_PLOT + at);
        const far = town.needs(placeOf((along[0] + along[1]) / 2, (across[0] + across[1]) / 2));
        return {
          seed: seedOfPlot,
          along,
          across,
          isFrontLow: row === 0,
          wide: (along[1] - along[0]) * long,
          deep: deep / rows,
          far,
          needs: reachToFill(plan.full, far, thrown(seedOfPlot, FULL)),
        };
      },
    };
  });
}

const FIRST_PLOT = 100;

/**
 * How far a town has to reach for a plot to have a house. A plot at the edge of the town may stay open. As the town goes on,
 * the same plot lies further in, where more of them are built on.
 */
function reachToFill(
  { middle, edge }: { readonly middle: number; readonly edge: number },
  far: number,
  own: number,
) {
  if (own < edge) return far;
  if (own >= middle) return Number.POSITIVE_INFINITY;
  return far / ((middle - own) / (middle - edge));
}

/** A plot waits for its first house for so many days at most. */
const LONGEST_WAIT = 6_000;
/** So many days lie between two of the days on which a house can make room for another. */
const SEASON = 14_000;

/** The houses that stand on a plot at any time in some days, in order. */
export function* housesOn(
  town: Town,
  plot: Plot,
  suited: readonly Suited<TypicalHouse>[],
  asked: Days,
): Generator<HouseOnDays> {
  const { seed, needs } = plot;
  const phase = thrown(seed, PHASE);
  const dayOf = (nth: number) => (nth + phase) * SEASON;
  const lastBefore = (day: number) => Math.floor(day / SEASON - phase);
  const waits = LONGEST_WAIT * thrown(seed, WAITS);
  const taken = (nth: number, day: number) => {
    const reach = reachOn(town.of, day);
    const own = seedIn(seedIn(seed, NEXT), nth);
    return { of: houseFor(plot, suited, day, reach, thrown(own, WHICH)), seed: own, reach };
  };
  /**
   * Whether the house that stands there makes room for another. What lasts long does so seldom. Where nothing would come in
   * its place, it stays.
   */
  const isRenewed = (nth: number) => {
    const { of, seed: own } = taken(nth, dayOf(nth));
    return of !== undefined && thrown(own, RENEWED) * inDays(of) < SEASON;
  };
  const settled = Math.max(lastChangeOf(suited), town.of.grew.at(-1)?.[0] ?? Number.NEGATIVE_INFINITY);
  /** Whether nothing will ever come in the place of the house that stands there. */
  const isForGood = (nth: number) => dayOf(nth) > settled && !taken(nth, dayOf(nth)).of;
  for (const { from: came, to: left } of whenWithin(town.of, needs)) {
    const first = came + waits;
    if (first >= asked.to || left <= asked.from || first >= left) continue;
    let nth = lastBefore(Math.max(asked.from, first));
    while (dayOf(nth) > first && !isRenewed(nth)) nth -= 1;
    let from = Math.max(first, dayOf(nth));
    while (from < asked.to && from < left) {
      let next = Math.max(nth, lastBefore(from)) + 1;
      while (dayOf(next) < left && !isRenewed(next)) {
        next = isForGood(next) ? Number.POSITIVE_INFINITY : next + 1;
      }
      const to = Math.min(left, dayOf(next));
      const { of, ...own } = taken(nth, from);
      if (of && to > asked.from) yield { of, ...own, from, to };
      [from, nth] = [to, next];
    }
  }
}

const LAST_CHANGES = new WeakMap<readonly Suited<TypicalHouse>[], number>();

/** The last day on which one of these sorts of houses begins or ends. From then on the same ones are built for ever. */
function lastChangeOf(suited: readonly Suited<TypicalHouse>[]): number {
  const known = LAST_CHANGES.get(suited);
  if (known !== undefined) return known;
  const days = suited.flatMap(({ days: { from, to } }) => [from, to]).filter(Number.isFinite);
  const last = Math.max(Number.NEGATIVE_INFINITY, ...days);
  LAST_CHANGES.set(suited, last);
  return last;
}

const LASTING = new WeakMap<TypicalHouse, number>();

function inDays(house: TypicalHouse): number {
  const known = LASTING.get(house);
  if (known !== undefined) return known;
  const days = inSeconds(house.lasts) / SECONDS_A_DAY;
  LASTING.set(house, days);
  return days;
}

/** A house that does not fit its plot is taken so much less often than one that does. */
const HARDLY_ON_PLOT = 0.01;

/** The sort of house that is built on a plot on a day, or nothing where none suits it. */
function houseFor(
  plot: Plot,
  suited: readonly Suited<TypicalHouse>[],
  day: number,
  reach: number,
  chance: number,
): TypicalHouse | undefined {
  const out = reach < VILLAGE ? undefined : Math.min(1, plot.far / reach);
  const weightOf = (one: Suited<TypicalHouse>) => {
    const often = oftenOn(one, day, reach);
    if (often === 0) return 0;
    const isInPlace = out === undefined || isIn(one.of.out, out);
    return often * (isInPlace ? 1 : HARDLY.inPlace) * fitOn(plot, one.of);
  };
  return oneOf(suited, weightOf, chance)?.of;
}

/** What stands free has so much room round it at least, in metres on each side. */
export const ROOM = 0.8;

/**
 * How far a house that stands wall to wall goes along the street at most, in metres. Two of a sort share a roof where a plot
 * is wide enough for both. But where the ridge runs away from the street, each has a roof of its own.
 */
export function widestOf({ wide, ridge }: Pick<TypicalHouse, 'wide' | 'ridge'>): number {
  return wide.most * (ridge === 'away from the street' ? ALONE : IN_PAIRS);
}

const [ALONE, IN_PAIRS] = [1.35, 2.3] as const;

/** How well a house fits a plot: 1 where it does, and nothing where it has no room at all. */
function fitOn({ wide, deep }: Plot, house: TypicalHouse): number {
  const { stands, wide: along, deep: back = along } = house;
  if (stands === 'free') return along.least + 2 * ROOM <= wide && back.least + ROOM <= deep ? 1 : 0;
  if (back.least > 1.3 * deep) return HARDLY_ON_PLOT;
  return wide >= 0.75 * along.least && wide <= widestOf(house) ? 1 : HARDLY_ON_PLOT;
}

/** Where the middle of a plot lies on the sheet of its town. */
export function middleOfPlot({ placeOf }: Quarter, { along, across }: Plot): Offset {
  return placeOf((along[0] + along[1]) / 2, (across[0] + across[1]) / 2);
}
