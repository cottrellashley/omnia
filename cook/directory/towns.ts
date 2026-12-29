import { directionOf, dot } from '../../contract/directions.ts';
import { asTyped, type NameEntry, type TownNamed } from '../../contract/directory.ts';
import { largestGround } from '../../contract/fit/ground.ts';
import type { Id } from '../../contract/names.ts';
import { grownBy, type Reach, reachIn } from '../../contract/settled.ts';
import type { Direction } from '../../contract/tiles.ts';
import type { ExactDate } from '../../contract/time/dates.ts';
import { dateOfYear, yearOf } from '../../contract/time/years.ts';
import type { Block } from '../block.ts';
import type { TownInPart } from '../ground/known.ts';
import type { NameOfTown } from '../ground/towns.ts';
import { yearZeroOf } from '../outside/typical.ts';

/*
 * The towns of the tables in the index of names, so that somebody can look for a town that nobody has described.
 *
 * Some towns have a thing of their own as well, which is no more than a name at a place. The two are one then. Whoever picks
 * the name comes to that thing, as close as to any other town, and at a date on which there was something to see.
 */

/** The towns of each globe that has a table of them. */
export type TownsOnGlobes = ReadonlyMap<Id, readonly TownInPart[]>;

/** A town is seen from so close that its houses can be told apart. A small one is whole in the picture then. */
const TIMES_ITS_REACH = 2.5;
const WIDEST = 1_200;

/** A town that reached so far, in metres, ranks half as high as any town could. */
const HALFWAY = 100_000;

/** A thing and a town of one name are the same where they lie no further from each other, in radii of their globe. */
const NEAR = 0.005;

/** The years of a calendar begin some days apart from the years of a table, which are all equally long. */
const SOME_DAYS = 0.1;

/** What the index of names says of the towns in a block. */
export interface TownsInIndex {
  /** One entry for each name of theirs that no thing bears at that place. */
  readonly entries: readonly NameEntry[];
  /** The town that a thing is, as it is best seen between two dates. Nothing, where it is none or was not there by then. */
  of(id: Id, from: ExactDate, until?: ExactDate): TownNamed | undefined;
}

interface Town extends TownInPart {
  readonly to: Direction;
  readonly grew: readonly Reach[];
  /** How far it ever reached, in metres. */
  readonly furthest: number;
  /** The first year in which nobody lived there any more. */
  readonly gone?: number;
}

export function townsNamedIn(block: Block, onGlobes: TownsOnGlobes): TownsInIndex {
  const yearZero = yearZeroOf(block);
  const ofThings = new Map<Id, { readonly on: Id; readonly town: Town }>();
  const entries = [...onGlobes].flatMap(([on, given]) => {
    const [{ years = [] } = {}, ball] = [block.known(on)?.towns, block.ball(on)];
    if (!ball) return [];
    const towns = given.flatMap((town) => townOf(town, years) ?? []);
    const radius = largestGround(ball.phases);
    const taken = new Set<NameOfTown>();
    for (const { id, names, to, isBare } of namesOnGround(block, on)) {
      const apart = (town: Town) => Math.sqrt(Math.max(0, 2 - 2 * dot(town.to, to)));
      const alike = (town: Town) => town.names.filter(({ name }) => names.has(asTyped(name)));
      const own = towns.filter((town) => apart(town) < NEAR && alike(town).length > 0);
      for (const name of own.flatMap(alike)) taken.add(name);
      if (!isBare) continue;
      // Under another name it is the town that covers the place.
      const over = towns.filter((town) => radius * apart(town) < town.furthest);
      const [town] = (own.length > 0 ? own : over).toSorted((a, b) => apart(a) - apart(b));
      if (town) ofThings.set(id, { on, town });
    }
    return towns.flatMap((town) => {
      const left = town.names.filter((name) => !taken.has(name));
      return left.flatMap((name) => entryOf(name, town, on, yearZero) ?? []);
    });
  });
  return {
    entries,
    of(id, from, until) {
      const found = ofThings.get(id);
      return found && seenBetween(found.town, found.on, yearZero, from, until);
    },
  };
}

function townOf(town: TownInPart, years: readonly number[]): Town | undefined {
  const grew = grownBy(years, town);
  const last = grew.at(-1);
  if (!last) return undefined;
  const gone = last.reach === 0 ? Math.min(last.year, (town.ended ?? last.year) + 1) : undefined;
  const furthest = Math.max(...grew.map(({ reach }) => reach));
  const to = directionOf(town.at);
  return { ...town, to, grew, furthest, ...(gone !== undefined && { gone }) };
}

/** A town by one of its names. Nothing, where it was not there in the years of that name. */
function entryOf(
  { name, years: [since, last] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY] }: NameOfTown,
  town: Town,
  on: Id,
  yearZero: number,
): NameEntry | undefined {
  const { part, grew, furthest, gone = Number.POSITIVE_INFINITY } = town;
  const [began, over] = [Math.max(since, grew[0]?.year ?? 0), Math.min(last + 1, gone)];
  const from = dateOfYear(began, yearZero);
  const until = over === Number.POSITIVE_INFINITY ? undefined : dateOfYear(over, yearZero);
  const seen = seenBetween(town, on, yearZero, from, until);
  if (!seen) return undefined;
  return {
    name,
    language: 'en',
    typed: asTyped(name),
    of: { town: seen },
    at: on,
    from,
    ...(until && { until }),
    ...(part !== '' && { within: withCapitals(part) }),
    rank: Math.round((1e4 * furthest) / (furthest + HALFWAY)) / 1e4,
  };
}

/**
 * A town as somebody comes to see it who wants to be there between two dates: in the last year of that time in which it was
 * as large as ever in it.
 */
function seenBetween(
  { at, grew, gone = Number.POSITIVE_INFINITY }: Town,
  on: Id,
  yearZero: number,
  from: ExactDate,
  until: ExactDate | undefined,
): TownNamed | undefined {
  const [first, last] = [grew[0]?.year ?? 0, grew.at(-1)?.year ?? 0];
  // A year counts where its middle lies in that time.
  const start = Math.max(first, Math.ceil(yearOf(from, yearZero) - 0.5 - SOME_DAYS));
  const isOver = until ? Math.ceil(yearOf(until, yearZero) - 0.5) : Number.POSITIVE_INFINITY;
  const end = Math.min(gone, isOver) - 1;
  // Between two years that are told it goes evenly from one reach to the other, so it is largest in one of these.
  const [best] = [start, ...grew.map(({ year }) => year), Math.min(end, last)]
    .filter((year) => year >= start && year <= end)
    .map((year) => ({ year, reach: reachIn({ grew }, year) }))
    .toSorted((a, b) => b.reach - a.reach || b.year - a.year);
  if (!best || best.reach === 0) return undefined;
  const width = Math.round(Math.min(WIDEST, TIMES_ITS_REACH * best.reach));
  // The hour may change by up to half a day for whoever comes to see it, and the town has to be there then too.
  const day = Math.max(dateOfYear(best.year + 0.5, yearZero).day, from.day + 1);
  return { on, at, width, largest: { day, nanoseconds: 0 } };
}

interface NamedOnGround {
  readonly id: Id;
  /** All that it was ever called, as a person would type that. */
  readonly names: ReadonlySet<string>;
  readonly to: Direction;
  /** Whether it is no more than a name at a place, so that all there is to see there is the town. */
  readonly isBare: boolean;
}

/** What lies on the ground of a globe. */
function namesOnGround(block: Block, on: Id): readonly NamedOnGround[] {
  return block.children(on).flatMap((id) => {
    const { names, place } = block.thing(id);
    if (!place || !('ground' in place)) return [];
    const isBare = !block.ball(id) && block.maps(id).length === 0 && block.children(id).length === 0;
    const typed = new Set(names.map(({ name }) => asTyped(name)));
    return [{ id, names: typed, to: directionOf(place.ground), isBare }];
  });
}

/** Words that stay as they are within a name. */
const SMALL = new Set(['and', 'of', 'the']);

/** The part of the world as a name: "Australia and New Zealand". */
function withCapitals(part: string): string {
  return part
    .split(' ')
    .map((word, at) => (at > 0 && SMALL.has(word) ? word : word.slice(0, 1).toUpperCase() + word.slice(1)))
    .join(' ');
}
