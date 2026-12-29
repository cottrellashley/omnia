import type { Checked } from './checked.ts';
import { directionOf, dot } from './directions.ts';
import type { Pair } from './places.ts';
import { pairOf } from './plane.ts';
import { andThen, type Given, inside, list, name, number, type Reader, repeatIn, say } from './reading.ts';
import { seedIn, thrown } from './seeds.ts';
import { directionIn, pixelAt, TILE_PIXELS, type Tile } from './tiles.ts';

/*
 * Where people settled on a globe, and how far each town reached at each of some years.
 *
 * A town is a place and a list of years with a reach. That is all that is known of nearly every town that ever stood: where
 * it lay, and about how many people lived there. Its streets and its houses follow by rule, from this and nothing else.
 *
 * A year is counted as the dates of a release are, with a year 0. So 753 BC is the year -752.
 */
export interface Settled {
  /** The longitude and the latitude of its middle. */
  readonly at: Pair;
  /**
   * How far it reached, in order of the years. Between two of them it goes evenly from one to the next. Before the first
   * there was nothing, and after the last it stays as it is. A reach of 0 says that everybody had left.
   */
  readonly grew: readonly Reach[];
  /** A number from 0 up to 1 that is its own. All that goes by chance in it follows from this. */
  readonly chance: number;
  /** The part of the world that it lies in, as in "western europe". */
  readonly part: string;
}

export interface Reach {
  readonly year: number;
  /** So many metres from its middle stand its last houses, or its wall. */
  readonly reach: number;
}

/** What a recipe says of the towns in words, and a page that holds them says as well. */
export interface WordsOfTowns {
  /** The years at which the reach of every town is told, in order. */
  readonly years: readonly number[];
  /** The parts of the world, in the order in which the map of the parts counts them, from 1. */
  readonly parts: readonly string[];
}

export const yearsInOrder: Reader<readonly number[]> = andThen(
  list(
    number('a whole year, as in 1850, or -752 for 753 BC', (year) => Number.isSafeInteger(year)),
    2,
  ),
  (years, given) => {
    const late = years.findIndex((year, at) => at > 0 && year <= (years[at - 1] as number));
    if (late < 0) return years;
    return say(inside(given, late), 'This is no later than the one before it. Put the years in order.');
  },
);

export const partsOfWorld: Reader<readonly string[]> = andThen(list(name), (parts, given: Given) => {
  const twice = repeatIn(parts);
  if (twice < 0) return parts;
  return say(inside(given, twice), `"${parts[twice]}" stands here twice. Name each part of the world once.`);
});

/** The towns of a globe as a page holds them. */
export interface TownsOnPage extends TownsInWords {
  /** The places of all towns: a byte of each for one digit, and then one of each for the next. */
  readonly places: Uint8Array;
  /** The reach of all towns in the first year, then of all in the next one. */
  readonly reaches: Uint8Array;
  /** Which part of the world each cell of a map of the whole globe belongs to. It is laid out as `known-ground.ts` says. */
  readonly partOf: Uint8Array;
}

/** What such a page says in words. */
export interface TownsInWords extends WordsOfTowns {
  /** How many towns there are, and how many cells lie across the map of the parts. */
  readonly many: number;
  readonly across: number;
  /** The year in which a town began, for those whose year is known, each by its place in the list. */
  readonly began: YearsOfTowns;
  /** The last year in which everybody still lived in a town, for those that came to a sudden end, in the same way. */
  readonly ended: YearsOfTowns;
}

type YearsOfTowns = readonly (readonly [town: number, year: number])[];

/** One town as a table tells of it. */
export interface TownInTable {
  readonly at: Pair;
  readonly began?: number;
  readonly ended?: number;
  /** A reach in metres for each of the years. */
  readonly reaches: readonly number[];
}

/** So many bytes tell a longitude, and as many a latitude. That is exact to some 2 metres on a globe like the Earth. */
const DIGITS = 3;
const STEPS_ROUND = 2 ** (8 * DIGITS);

/** The shortest reach that is told, in metres. Every `STEPS_TO_DOUBLE` steps more it is twice as far. 0 says nobody. */
const SHORTEST = 25;
const STEPS_TO_DOUBLE = 12;
/** Every reach that a byte can tell. */
const REACHES = [0, ...stepsUp(SHORTEST, STEPS_TO_DOUBLE, 255)];

/** Numbers from the first on, each so much larger than the one before that some steps make it twice as large. */
function stepsUp(first: number, toDouble: number, many: number): number[] {
  // The root is closed in on by halving, because `Math.pow` need not come out alike on every machine.
  let [low, high] = [1, 2];
  for (let halvings = 0; halvings < 60; halvings += 1) {
    const middle = (low + high) / 2;
    if (powerOf(middle, toDouble) < 2) low = middle;
    else high = middle;
  }
  return Array.from({ length: many }, (_, at) => {
    return first * 2 ** Math.floor(at / toDouble) * powerOf(low, at % toDouble);
  });
}

function powerOf(number: number, times: number): number {
  let power = 1;
  for (let time = 0; time < times; time += 1) power *= number;
  return power;
}

/** Lays the towns out as a page holds them, with the words and the bytes apart. */
export function townsLaidOut(
  words: WordsOfTowns,
  given: readonly TownInTable[],
  partOf: Uint8Array,
): { readonly words: TownsInWords; readonly bytes: readonly Uint8Array[] } {
  // Neighbours come after each other, so the page packs well. The order says nothing else.
  const towns = given.toSorted((a, b) => bandOf(a) - bandOf(b) || a.at[0] - b.at[0] || a.at[1] - b.at[1]);
  const many = towns.length;
  const places = new Uint8Array(2 * DIGITS * many);
  const reaches = new Uint8Array(words.years.length * many);
  for (const [town, { at, reaches: told }] of towns.entries()) {
    for (const [axis, step] of stepsOf(at).entries()) {
      for (let digit = 0; digit < DIGITS; digit += 1) {
        places[(axis * DIGITS + digit) * many + town] = step >>> (8 * (DIGITS - 1 - digit));
      }
    }
    for (const [year, reach] of told.entries()) reaches[year * many + town] = numberFor(reach);
  }
  const across = Math.sqrt(2 * partOf.length);
  const yearsOf = (which: 'began' | 'ended'): YearsOfTowns =>
    towns.flatMap(({ [which]: year }, town) => (year === undefined ? [] : [[town, year] as const]));
  // Most towns reach nearly as far as in the year before, so a year is told by what it adds.
  const steps = reaches.map((number, at) => number - (at < many ? 0 : (reaches[at - many] as number)));
  const known = { began: yearsOf('began'), ended: yearsOf('ended') };
  return { words: { ...words, many, across, ...known }, bytes: [places, steps, partOf] };
}

/** Cuts what follows the words of a page into its parts. */
export function townsLaidIn(words: TownsInWords, written: Uint8Array): Checked<TownsOnPage> {
  const { years, many, across } = words;
  const [placesEnd, reachesEnd] = [2 * DIGITS * many, (2 * DIGITS + years.length) * many];
  const needs = reachesEnd + (across * across) / 2;
  if (written.length !== needs) {
    return { fault: `The towns on this page should take ${needs} bytes, and they take ${written.length}.` };
  }
  const reaches = written.slice(placesEnd, reachesEnd);
  for (let at = many; at < reaches.length; at += 1) {
    reaches[at] = (reaches[at] as number) + (reaches[at - many] as number);
  }
  const [places, partOf] = [written.slice(0, placesEnd), written.slice(reachesEnd)];
  return { value: { ...words, places, reaches, partOf } };
}

function bandOf({ at: [, latitude] }: TownInTable): number {
  return Math.floor(90 - latitude);
}

/** A place in whole steps: from 180 degrees west to the east, and from the south pole to the north. */
function stepsOf([longitude, latitude]: Pair): readonly [across: number, up: number] {
  const across = Math.round(((longitude + 180) / 360) * STEPS_ROUND) % STEPS_ROUND;
  return [across, Math.min(STEPS_ROUND - 1, Math.round(((latitude + 90) / 180) * STEPS_ROUND))];
}

function numberFor(reach: number): number {
  if (reach <= 0) return 0;
  const next = REACHES.findIndex((told) => told >= reach);
  if (next <= 1) return next < 0 ? REACHES.length - 1 : 1;
  const [less, more] = [REACHES[next - 1] as number, REACHES[next] as number];
  return reach - less < more - reach ? next - 1 : next;
}

/** A town reaches so far in the year in which it began, where that year is known. */
const AT_FIRST = 40;

/**
 * The towns that ever came within so many metres of a place, on a globe with this radius in metres. The one that reached
 * furthest comes first.
 */
export function settledNear(
  towns: TownsOnPage,
  radius: number,
  place: Pair,
  within: number,
): readonly Settled[] {
  const { many, places } = towns;
  const way = directionOf(place);
  const near: { town: number; at: Pair; furthest: number }[] = [];
  const digits = (axis: number, town: number) => {
    let step = 0;
    for (let digit = 0; digit < DIGITS; digit += 1) {
      step = 256 * step + (places[(axis * DIGITS + digit) * many + town] as number);
    }
    return step;
  };
  const { maximum, rows, order, largest } = indexOfTowns(towns, digits);
  // A central angle in degrees is at most 90 times its chord on a unit sphere.
  // Use only that conservative bound to choose rows. The chord below decides membership.
  const degrees = Math.min(180, (90 * (within + largest)) / radius);
  const start = rows[Math.max(0, Math.floor(90 + place[1] - degrees))] ?? 0;
  const end = rows[Math.min(181, 1 + Math.floor(90 + place[1] + degrees))] ?? many;
  for (let i = start; i < end; i++) {
    const town = order[i] as number;
    const latitude = (digits(1, town) / STEPS_ROUND) * 180 - 90;
    if (Math.abs(latitude - place[1]) > degrees) continue;
    const at: Pair = [(digits(0, town) / STEPS_ROUND) * 360 - 180, latitude];
    const furthest = REACHES[maximum[town] as number] as number;
    if (radius * apart(way, directionOf(at)) <= within + furthest) near.push({ town, at, furthest });
  }
  near.sort((a, b) => b.furthest - a.furthest || a.town - b.town);
  return near.map(({ town, at }) => ({
    at,
    grew: grewOf(towns, town),
    chance: thrown(seedIn(digits(0, town), 0), digits(1, town)),
    part: partAt(towns, at),
  }));
}

/** A house at the edge of a town may stick out so far, in metres. */
export const STICKS_OUT = 30;

/** The towns that may ever have reached into a piece of a globe, the one that reached furthest first. */
export function settledRound(towns: TownsOnPage, radius: number, piece: Tile): readonly Settled[] {
  const middle = pairOf(directionIn(piece, 0.5, 0.5));
  return settledNear(towns, radius, middle, 0.75 * pixelAt(radius, piece.level) * TILE_PIXELS + STICKS_OUT);
}

/** The straight way between two places on a globe, in shares of its radius. */
function apart(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  return Math.sqrt(Math.max(0, 2 - 2 * dot(a, b)));
}

interface TownIndex {
  readonly maximum: Uint8Array;
  readonly order: Uint32Array;
  readonly rows: Uint32Array;
  readonly largest: number;
}
const indices = new WeakMap<TownsOnPage, TownIndex>();

/** Index the immutable page once, in five bytes per town plus the row starts.
 * The publisher's row order and rounding near a band boundary do not matter.
 * A search visits just the latitude bands it touches and reads no old years
 * for a town outside its circle. The index leaves with the page. */
function indexOfTowns(source: TownsOnPage, digits: (axis: number, town: number) => number): TownIndex {
  const known = indices.get(source);
  if (known) return known;
  const { many, reaches, years } = source;
  const maximum = new Uint8Array(many);
  let most = 0;
  for (let y = 0; y < years.length; y++) {
    for (let town = 0; town < many; town++) {
      const n = reaches[y * many + town] as number;
      if (n > (maximum[town] as number)) maximum[town] = n;
      if (n > most) most = n;
    }
  }
  const rows = new Uint32Array(182);
  const order = new Uint32Array(many);
  const rowOf = (town: number) => Math.floor((180 * digits(1, town)) / STEPS_ROUND);
  for (let t = 0; t < many; t++) {
    const i = rowOf(t) + 1;
    rows[i] = (rows[i] as number) + 1;
  }
  for (let i = 1; i < rows.length; i++) rows[i] = (rows[i] as number) + (rows[i - 1] as number);
  const next = rows.slice();
  for (let t = 0; t < many; t++) {
    const band = rowOf(t),
      i = next[band] as number;
    order[i] = t;
    next[band] = i + 1;
  }
  const index = { maximum, rows, order, largest: REACHES[most] as number };
  indices.set(source, index);
  return index;
}

function grewOf({ years, many, reaches, began, ended }: TownsOnPage, town: number): readonly Reach[] {
  const told = years.map((_, at) => REACHES[reaches[at * many + town] as number] as number);
  const [start, end] = [began, ended].map((all) => all.find(([of]) => of === town)?.[1]);
  return grownBy(years, { reaches: told, began: start, ended: end });
}

/** How a town grew and was left, by its reach in each of some years, and by its first and its last year where those are known. */
export function grownBy(
  years: readonly number[],
  {
    reaches,
    began: start,
    ended: end,
  }: { [Field in 'began' | 'ended']?: number | undefined } & Pick<TownInTable, 'reaches'>,
): readonly Reach[] {
  const told = years.map((year, at) => ({ year, reach: reaches[at] as number }));
  const first = told.findIndex(({ reach }) => reach > 0);
  if (first < 0) return [];
  const last = told.findLastIndex(({ reach }) => reach > 0);
  const grew = told.slice(first, last + 2);
  const { year, reach } = grew[0] as Reach;
  const early =
    start === undefined || start >= year ? [] : [{ year: start, reach: Math.min(AT_FIRST, reach) }];
  if (end === undefined) return [...early, ...grew];
  // It stays as large as it was until its last year is over, and in the year after that all leave.
  const before = grew.filter(({ year }) => year <= end);
  const whole = (before.at(-1) as Reach | undefined)?.reach ?? reach;
  return [...early, ...before, { year: end + 1, reach: whole }, { year: end + 2, reach: 0 }];
}

/** The part of the world that a place lies in, or no words where the map says none. */
export function partAt(
  { parts, partOf, across }: Pick<TownsOnPage, 'parts' | 'partOf' | 'across'>,
  [longitude, latitude]: Pair,
): string {
  const column = Math.floor(((longitude + 180) / 360) * across) % across;
  const row = Math.min(across / 2 - 1, Math.max(0, Math.floor(((90 - latitude) / 180) * (across / 2))));
  return parts[(partOf[row * across + column] as number) - 1] ?? '';
}

/** How far a town reached in a year, in metres. The year may be a part of one. */
export function reachIn({ grew }: Pick<Settled, 'grew'>, year: number): number {
  const next = grew.findIndex((step) => step.year > year);
  const from = grew[next < 0 ? grew.length - 1 : next - 1];
  if (!from) return 0;
  const to = grew[next];
  if (!to) return from.reach;
  return from.reach + ((year - from.year) / (to.year - from.year)) * (to.reach - from.reach);
}

/** How far a town reached on a day, in metres. */
export function townReach(grew: readonly (readonly [number, number])[], day: number): number {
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
