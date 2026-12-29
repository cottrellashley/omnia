import type { Range } from '../contract/amounts.ts';
import type { ClimateHere } from '../contract/climates.ts';
import type { Pair } from '../contract/places.ts';
import type { Suits } from '../contract/suits.ts';
import type { ExactDate } from '../contract/time/dates.ts';
import { isThere } from '../contract/time/life.ts';
import type {
  KindOfGround,
  PartOfGlobe,
  StandsHere,
  Surface,
  TypicalGround,
  TypicalThing,
} from '../contract/typical.ts';

/*
 * The rule that says which kinds of typical ground lie at a place on a date, and what stands on each of them.
 *
 * Several kinds may suit one place. Each then has a share of it, and the shares go over into one another as the climate
 * does. So no line runs through the land where one kind ends, and the heights of the ground have no step there.
 */

/** What is known of a place on a date. */
export interface Facts {
  readonly surface: Surface;
  readonly climate: ClimateHere;
  readonly date: ExactDate;
  /**
   * The kinds that somebody knows to have been there, with their shares. Then the climate has no say in it. A map may show
   * an ice sheet as land, so what is known can lay ice on land too.
   */
  readonly known?: readonly { readonly kind: string; readonly share: number }[];
  /**
   * Where the ground lies on the globe when none of its plates has turned, in degrees to the east and to the north. What
   * there is only in some parts of the globe is not there while nobody says this.
   */
  readonly place?: Pair;
}

export interface Shared<Of> {
  readonly of: Of;
  /** How much of the place it has. The shares of all that are there add up to 1. */
  readonly share: number;
}

/** The kinds of ground at a place, from the one with the largest share down. There are none where no kind suits it. */
export function kindsAt({ kinds }: Pick<TypicalGround, 'kinds'>, facts: Facts): Shared<KindOfGround>[] {
  const { surface, climate, date, known } = facts;
  const inTime = kinds.filter(({ life }) => !life || isThere(date, life));
  const named = inTime.filter(
    ({ on }) => on.includes(surface) || (surface === 'land' && on.includes('ice on land')),
  );
  const shares = named.map((of) => ({ of, share: known?.find(({ kind }) => kind === of.name)?.share ?? 0 }));
  // What is known may name kinds that this globe has not, or none that can lie on such a surface.
  if (shares.some(({ share }) => share > 0)) return sharedOut(shares);
  const there = inTime.filter(({ on, onlyKnown }) => !onlyKnown && on.includes(surface));
  return sharedOut(there.map((of) => ({ of, share: suitedTo(of, climate) })));
}

/** The things of the sort that a kind of ground asks for, by how often each of them is met there. */
export function standingOn(
  { things }: Pick<TypicalGround, 'things'>,
  { sort }: Pick<StandsHere, 'sort'>,
  { climate, date, place }: Pick<Facts, 'climate' | 'date' | 'place'>,
): Shared<TypicalThing>[] {
  const there = things.filter((thing) => thing.sort === sort && (!thing.life || isThere(date, thing.life)));
  return sharedOut(
    there.map((of) => ({ of, share: of.often * suitedTo(of, climate) * liesIn(of.onlyIn, place) })),
  );
}

function sharedOut<Of>(all: readonly Shared<Of>[]): Shared<Of>[] {
  const there = all.filter(({ share }) => share > 0);
  const sum = there.reduce((sum, { share }) => sum + share, 0);
  return there.map(({ of, share }) => ({ of, share: share / sum })).sort((a, b) => b.share - a.share);
}

/**
 * So many degrees past an end of its range nothing lives any more, and as many inside of it all is well. That is so for the
 * warmth, and for longitudes and latitudes too.
 */
const DEGREES = 2;
/** The same for the rain, as a share of the end of the range. What asks for 500 mm still has a little of 400 mm. */
const OF_RAIN = 0.2;

/** How well a climate suits something, from 0 to 1. At the very end of a range it is one half. */
export function suitedTo({ coldest, warmest, rain }: Suits, climate: ClimateHere): number {
  return (
    within(coldest, climate.coldest, () => DEGREES) *
    within(warmest, climate.warmest, () => DEGREES) *
    within(rain, climate.rain, (end) => OF_RAIN * end)
  );
}

/** How far a place lies in one of these parts of a globe, from 0 to 1. At the very border of a part it is one half. */
function liesIn(parts: readonly PartOfGlobe[] | undefined, place: Pair | undefined): number {
  if (!parts) return 1;
  if (!place) return 0;
  const [east, north] = place;
  const inPart = (part: PartOfGlobe) => {
    return (
      within(open(part.east, 180), east, () => DEGREES) * within(open(part.north, 90), north, () => DEGREES)
    );
  };
  return Math.max(...parts.map(inPart));
}

/** Longitudes or latitudes that have no border where the globe itself has none: at a pole, and where east meets west. */
function open(range: Range | undefined, most: number): Range | undefined {
  if (!range) return undefined;
  return {
    least: range.least <= -most ? Number.NEGATIVE_INFINITY : range.least,
    most: range.most >= most ? Number.POSITIVE_INFINITY : range.most,
  };
}

function within(range: Range | undefined, is: number, softIn: (end: number) => number): number {
  if (!range) return 1;
  const past = (end: number, by: number) => {
    const soft = softIn(end);
    return soft === 0 ? Number(by >= 0) : softly((by / soft + 1) / 2);
  };
  return past(range.least, is - range.least) * past(range.most, range.most - is);
}

/** From 0 up to 1, with no bend at either end. */
function softly(share: number): number {
  const at = Math.min(1, Math.max(0, share));
  return at * at * (3 - 2 * at);
}
