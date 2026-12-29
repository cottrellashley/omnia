import type { Range } from '../../../../contract/amounts.ts';
import type { ClimateHere } from '../../../../contract/climates.ts';
import type { Pair } from '../../../../contract/places.ts';
import { type Compass, compassAt, type Offset, offsetOf, wayTo } from '../../../../contract/plane.ts';
import { seedIn, thrown } from '../../../../contract/seeds.ts';
import type { Direction } from '../../../../contract/tiles.ts';
import type { Life } from '../../../../contract/time/life.ts';
import type { InTowns, TypicalTowns, Within } from '../../../../contract/towns.ts';
import { suitedTo } from '../../../typical.ts';
import { noiseAt } from '../noise.ts';

/*
 * A typical town: all that has to be known of it, and what follows from that for the town as a whole.
 *
 * A town lies on a flat sheet that touches the globe in its middle. Places on it are told in metres to the east and to
 * the north. How far a place is from the middle is what decides about it: a house stands there while the town reaches so
 * far. The way out is made a little longer here and there by chance, so that no town ends in a circle.
 */

/** What is known of a town. All else about it follows from this and from the rules of its globe. */
export interface TownHere {
  /** Its middle, where its first houses stood. */
  readonly at: Pair;
  /**
   * How far its houses reached from there, in metres, on each of these days, in order. It goes evenly from one to the next.
   * Before the first there is no town. 0 is a town that was left.
   */
  readonly grew: readonly (readonly [day: number, reach: number])[];
  /** All of it that goes by chance follows from this: a whole number, and another one for each town. */
  readonly seed: number;
  /** The region that it lies in, by the name that the rules have for it. */
  readonly region: string;
  readonly climate: ClimateHere;
  /** Said of a village that nobody told of. The rules laid it out with the fields round it, and those come up to its houses. */
  readonly isVillage?: true;
}

/** Some time, told in days as an exact date counts them, with parts of a day. */
export interface Days {
  readonly from: number;
  readonly to: number;
}

/** A town with its sheet. */
export interface Town {
  readonly of: TownHere;
  /** The place on the sheet where a way from the middle of the globe comes through, and the other way round. */
  readonly offsetOf: (way: Direction) => Offset;
  readonly wayOf: (place: Offset) => Direction;
  /** How far the town has to reach for something to stand at a place. It is never less than the way there. */
  readonly needs: (place: Offset) => number;
}

/** The seeds of what belongs to the town as a whole. */
const [OUTLINE, CHOICE] = [1, 2] as const;

/** The way out is up to so much longer than it is, as a share, and so many metres lie from one bay of the edge to the next. */
const [STRAYS, BAYS] = [0.45, 520] as const;

export function townOf(of: TownHere, radius: number): Town {
  const compass: Compass = compassAt(of.at);
  const seed = seedIn(of.seed, OUTLINE);
  return {
    of,
    offsetOf: (way) => offsetOf(compass, way, radius),
    wayOf: (place) => wayTo(compass, place, radius),
    needs([x, y]) {
      const strays = 0.5 + 0.8 * noiseAt(seed, x / BAYS, y / BAYS, 0.5);
      return Math.sqrt(x * x + y * y) * (1 + STRAYS * Math.min(1, Math.max(0, strays)));
    },
  };
}

/** How far a town reached on a day, in metres. */
export function reachOn({ grew }: Pick<TownHere, 'grew'>, day: number): number {
  let before: (typeof grew)[number] | undefined;
  for (const now of grew) {
    if (now[0] > day) {
      if (!before) return 0;
      return before[1] + ((now[1] - before[1]) * (day - before[0])) / (now[0] - before[0]);
    }
    before = now;
  }
  return before?.[1] ?? 0;
}

/** The farthest that a town reached in some time. */
export function furthestIn(town: Pick<TownHere, 'grew'>, { from, to }: Days): number {
  const between = town.grew.flatMap(([day, reach]) => (day > from && day < to ? [reach] : []));
  return Math.max(reachOn(town, from), reachOn(town, to), ...between);
}

/** When a town reached so far or further, in order. The last time may have no end. */
export function whenWithin({ grew }: Pick<TownHere, 'grew'>, needs: number): Days[] {
  const all: Days[] = [];
  let since: number | undefined;
  for (const [at, [day, reach]] of grew.entries()) {
    const [toDay, toReach] = grew[at + 1] ?? [Number.POSITIVE_INFINITY, reach];
    if (since === undefined && reach >= needs) since = day;
    if (reach >= needs === toReach >= needs) continue;
    const crossed = day + ((toDay - day) * (needs - reach)) / (toReach - reach);
    if (since === undefined) since = crossed;
    else {
      if (crossed > since) all.push({ from: since, to: crossed });
      since = undefined;
    }
  }
  if (since !== undefined) all.push({ from: since, to: Number.POSITIVE_INFINITY });
  return all;
}

/** The name of the kind of ground that lies under a town. */
export function groundOf({ ground, grounds }: TypicalTowns, { climate }: Pick<TownHere, 'climate'>): string {
  return grounds.find((other) => suitedTo(other, climate) >= 0.5)?.ground ?? ground;
}

/** What of a list belongs to a town at all, whatever the date and the size, with how often it is met there. */
export interface Suited<Of> {
  readonly of: Of;
  readonly share: number;
  readonly days: Days;
}

export function suitedIn<Of extends InTowns>(
  all: readonly Of[],
  { at, region, climate }: TownHere,
): Suited<Of>[] {
  return all.flatMap((of) => {
    if (of.regions && !of.regions.includes(region)) return [];
    if (of.within && !isWithin(of.within, at)) return [];
    return [{ of, share: of.often * suitedTo(of, climate), days: daysOf(of.life) }];
  });
}

/**
 * What does not fit a town in one way is taken so much less often than what does. So it is met only where nothing fits, and
 * no town is without houses. The climate counts for most, then how large the town is, and then the place in it.
 */
export const HARDLY = { inClimate: 1e-9, inSize: 1e-6, inPlace: 1e-4 } as const;

/** How often something is taken on a day, in a town that reaches so far. What nobody built then is never taken. */
export function oftenOn({ of, share, days }: Suited<InTowns>, day: number, reach: number): number {
  if (day < days.from || day >= days.to) return 0;
  return Math.max(share, HARDLY.inClimate) * (isIn(of.reach, reach) ? 1 : HARDLY.inSize);
}

function isWithin({ west, south, east, north }: Within, [longitude, latitude]: Pair): boolean {
  if (latitude < south || latitude > north) return false;
  // A piece may go on over the line where the longitudes begin again.
  return west <= east ? longitude >= west && longitude <= east : longitude >= west || longitude <= east;
}

function daysOf(life: Life | undefined): Days {
  return {
    from: life?.start.date.day ?? Number.NEGATIVE_INFINITY,
    to: life?.end?.date.day ?? Number.POSITIVE_INFINITY,
  };
}

/** Whether something fits a town of that size on a day in every way. */
export function isMetOn({ of, share, days }: Suited<InTowns>, day: number, reach: number): boolean {
  return share > 0 && day >= days.from && day < days.to && isIn(of.reach, reach);
}

export function isIn(range: Range | undefined, amount: number): boolean {
  return !range || (amount >= range.least && amount <= range.most);
}

/** One of several by a number from 0 to 1, each as often as its weight has it. */
export function oneOf<Of>(all: readonly Of[], weightOf: (one: Of) => number, chance: number): Of | undefined {
  let sum = 0;
  for (const one of all) sum += weightOf(one);
  let left = chance * sum;
  for (const one of all) {
    left -= weightOf(one);
    if (left < 0) return one;
  }
  return undefined;
}

/**
 * What a town as a whole takes out of a list for a part of it that it comes to on a day, such as the plan of a quarter. It
 * goes by how large the town was yet to become in the time of each. So a village that grew into a town was laid out as one.
 */
export function takenBy<Of extends InTowns>(
  town: Pick<TownHere, 'grew' | 'seed'>,
  all: readonly Suited<Of>[],
  day: number,
): Of | undefined {
  const weightOf = (one: Suited<Of>) => {
    return oftenOn(one, day, furthestIn(town, { from: day, to: one.days.to }));
  };
  return oneOf(all, weightOf, thrown(town.seed, CHOICE))?.of;
}
