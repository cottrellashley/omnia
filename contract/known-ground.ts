import { type ShareByDate, share, sharesByDate } from './amounts.ts';
import type { Checked } from './checked.ts';
import type { ClimateHere } from './climates.ts';
import { type Evidence, evidenceFor } from './evidence.ts';
import { secondsBetween } from './lives.ts';
import { type Id, id } from './names.ts';
import { type Pair, pair } from './places.ts';
import {
  andThen,
  type Given,
  inside,
  list,
  name,
  number,
  optional,
  type Reader,
  record,
  repeatIn,
  say,
  words,
} from './reading.ts';
import type { Terms } from './release.ts';
import {
  partsOfWorld,
  type TownsInWords,
  type TownsOnPage,
  townsLaidIn,
  type WordsOfTowns,
  yearsInOrder,
} from './settled.ts';
import {
  addSpan,
  compareDates,
  type ExactDate,
  inSeconds,
  type Span,
  spanOf,
  toNanoseconds,
} from './time/dates.ts';
import type { DateWithDoubt } from './time/given.ts';
import { date, duration } from './time/life.ts';
import { shareGone } from './time/notches.ts';

/*
 * Which kinds of ground lay where on a globe, as far as maps tell.
 *
 * Typical ground (`typical.ts`) goes by the climate, which tells what could grow at a place. Where maps tell what did grow
 * there, and how much of it was field, that comes first. So a globe may have one record of its known ground.
 *
 * Over a very long time most places go to and fro between two kinds: one while little ice lies on the world, and one in the
 * cold. So a map for each date is not needed. For each place the record holds both kinds, and how much ice it takes to go
 * from one to the other. A list says how much ice there was on every date.
 *
 * Fields, pasture and towns do not go to and fro. They have a map for each of some dates. And where each town lay, and how
 * far it reached in which year, stands in a table (`settled.ts`).
 *
 * All maps lie in PNG files with one number of 8 bits for each pixel. In a file they lie below each other. Each map shows
 * the whole globe, with twice as many cells across as down. Its rows run from the north to the south, and each from 180
 * degrees west to the east. A cell tells of the ground round its middle.
 */
export interface KnownGround extends WordsOfKnown {
  /** The thing whose globe it is. */
  readonly of: Id;
  /**
   * The maps of the kinds, in this order:
   *
   * | Map | It tells |
   * |---|---|
   * | 1 | the ground while there is little ice, by its place in `mixes`. 0 stands for a place that is no dry land then |
   * | 2 | the ground that lay there before that, in the same way, or 0 |
   * | 3 | until when: so many steps after the start of `before` |
   * | 4 | the ground in the cold, by its place in `mixes`, or 0 |
   * | 5 | from how much ice on that lies there: `ALL_ICE` for all of it, and `NEVER` where it never does |
   * | 6 | from how much ice on the place lies under the ice, in the same way |
   */
  readonly kinds: MapsInFile;
  /** One map for each kind that is used and each of its dates: all dates of the first kind, and then those of the next. */
  readonly used: MapsInFile & WordsOfKnown['used'];
  /** Two maps for each number of a climate, for as little ice as ever and for all of it. */
  readonly climate: MapsInFile;
  readonly towns?: TownsInFiles;
  readonly evidence: readonly Evidence[];
}

/**
 * The towns of a globe, and one map with the part of the world that each place belongs to. The table is a CSV file. After
 * its head it has a row for each town, with these columns:
 *
 * | Column | It tells |
 * |---|---|
 * | 1 | its name, by which people look for it. After a ";" more names may follow, as in "Tokyo; Edo (1457 to 1868)" |
 * | 2 and 3 | the longitude and the latitude of its middle, in degrees |
 * | 4 | the year in which it began, where that is known |
 * | 5 | the last year in which everybody still lived there, where it came to a sudden end |
 * | 6 | the first of `years` for which its reach is told |
 * | 7 | its reach in metres in that year, and after a space in each of the years that follow. 0 says that it was left |
 *
 * A name with years is told of the town in those alone, from the first of them to the last. The first name has none.
 *
 * A town with a last year keeps its last reach until that year is over, and a year later nobody is there. Without one it
 * dwindles evenly until the next year that has a 0. A town that came and went between two of the `years` tells its reach
 * in the later one.
 */
export interface TownsInFiles extends WordsOfTowns, MapsInFile {
  /** The file, named from the folder of the recipe, and the first 32 digits of its SHA-256. */
  readonly table: string;
  readonly tableHash: string;
}

/** A dated block of open ground within a town. */
export interface Common {
  /** Centre, width and length in metres, long axis clockwise from north, and first date reserved from development. */
  readonly at: Pair;
  readonly width: number;
  readonly length: number;
  readonly bearing: number;
  readonly start: DateWithDoubt;
}

export interface WordsOfKnown {
  readonly commons?: readonly Common[];
  /** The first date that it tells of. It tells of all that come after. */
  readonly start: DateWithDoubt;
  /** What a number in the maps of the kinds means, counted from 1. */
  readonly mixes: readonly Mix[];
  /** The kind that lies under every place that the sixth map puts under the ice. */
  readonly underIce: string;
  /** How much ice lay on the land, from as little as ever, 0, to as much as at its height, 1. */
  readonly ice: readonly ShareByDate[];
  readonly before: GroundBefore;
  readonly used: UsedGround;
}

/** Kinds of ground that lie side by side at one place, each with its share. All shares add up to 1. */
export type Mix = readonly ShareOfKind[];

export interface ShareOfKind {
  /** The name of a kind in the typical ground of the same globe. */
  readonly kind: string;
  readonly share: number;
}

/** What the numbers in the third map mean. */
export interface GroundBefore {
  readonly start: DateWithDoubt;
  readonly step: Span;
  /** With more ice than this no place has the ground of the second map. */
  readonly ice: number;
}

export interface UsedGround {
  readonly kinds: readonly string[];
  /** The barren kinds, which nobody puts to a use. The maps tell how much is used of all that is not barren. */
  readonly notOn: readonly string[];
  /** Between two of them it goes evenly from one to the next. Before the first there was none. */
  readonly dates: readonly DateWithDoubt[];
}

export interface MapsInFile {
  /** The file, named from the folder of the recipe, and the first 32 digits of its SHA-256. */
  readonly png: string;
  readonly pngHash: string;
}

/** The number in a map that stands for all the ice, and the one that no ice ever reaches. */
export const ALL_ICE = 200;
export const NEVER = 255;

/** The number in a map that stands for a use of all the ground. The share is the square of the part that is reached. */
export const ALL_USED = 31;

/** Of the climate: 0 stands for no answer. Else a number is so many degrees more, and rain is its square, shared by this. */
const DEGREES_MORE = 100;
const PARTS_OF_RAIN = 8;

const file = words(
  'the name of a PNG file that lies beside this recipe, or in a folder there, as in "maps/kinds.png"',
  /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.png$/,
);
const table = words(
  'the name of a CSV file that lies beside this recipe, or in a folder there, as in "maps/towns.csv"',
  /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.csv$/,
);
const hash = words('the first 32 digits of the SHA-256 of that file', /^[\da-f]{32}$/);

export function knownGround(terms: Terms): Reader<KnownGround> {
  const maps = { png: file, pngHash: hash };
  const mix = andThen(list(record<ShareOfKind>({ kind: name, share: optional(share, 1) })), addsUp);
  return record<KnownGround>({
    of: { field: 'known ground', reader: id },
    start: date(terms),
    mixes: list(mix),
    underIce: name,
    ice: sharesByDate(terms),
    before: record<GroundBefore>({ start: date(terms), step: duration(terms), ice: share }),
    kinds: record<MapsInFile>(maps),
    used: record<KnownGround['used']>({
      ...maps,
      kinds: list(name),
      notOn: optional(list(name), []),
      dates: andThen(list(date(terms), 2), eachLater),
    }),
    climate: record<MapsInFile>(maps),
    commons: optional(
      list(
        record<Common>({
          at: pair,
          width: number('a positive width in metres', (n) => n > 0),
          length: number('a positive length in metres', (n) => n > 0),
          bearing: number('degrees clockwise from north', (n) => n >= 0 && n < 360),
          start: date(terms),
        }),
      ),
    ),
    towns: optional(
      record<TownsInFiles>({ ...maps, table, tableHash: hash, years: yearsInOrder, parts: partsOfWorld }),
    ),
    evidence: evidenceFor('kinds', 'ice', 'used', 'climate', 'towns', 'commons'),
  });
}

/** Refuses a mix whose shares are not one whole, and one that names a kind twice. */
function addsUp(mix: Mix, given: Given): Mix {
  const sum = mix.reduce((sum, { share }) => sum + share, 0);
  const twice = repeatIn(mix.map(({ kind }) => kind));
  if (twice >= 0) say(inside(given, twice, 'kind'), `"${mix[twice]?.kind}" stands here twice. Name it once.`);
  if (Math.abs(sum - 1) < 1e-9) return mix;
  return say(given, `These shares add up to ${Number(sum.toFixed(6))}. Together they have to be 1.`);
}

function eachLater(dates: readonly DateWithDoubt[], given: Given): readonly DateWithDoubt[] {
  const late = dates.findIndex(({ date }, at) => {
    const before = dates[at - 1];
    return before !== undefined && compareDates(before.date, date) >= 0;
  });
  if (late < 0) return dates;
  return say(inside(given, late), 'This is no later than the one before it. Put the list in order of date.');
}

/** What a page of known ground says in words, before its maps and its towns. */
export interface WordsOnPage extends WordsOfKnown {
  readonly towns?: TownsInWords;
}

/** The known ground of a globe as a page holds it: what the recipe says of it in words, and all of its maps. */
export interface KnownOnPage extends WordsOfKnown {
  readonly maps: MapsOfKnown;
  readonly towns?: TownsOnPage;
}

/** Reads all that follows the words of such a page: its maps, and then its towns. */
export function knownLaidIn(
  { towns: told, ...words }: WordsOnPage,
  across: CellsAcross,
  written: Uint8Array,
): Checked<KnownOnPage> {
  const end = told ? bytesOfMaps(words.used, across) : written.length;
  const { value: maps, fault } = mapsLaidIn(words.used, across, written.subarray(0, end));
  if (!maps) return { fault };
  if (!told) return { value: { ...words, maps } };
  const { value: towns, fault: ofTowns } = townsLaidIn(told, written.subarray(end));
  return towns ? { value: { ...words, maps, towns } } : { fault: ofTowns };
}

/** The maps of the three files of a recipe, each in the order that `KnownGround` gives. */
export interface MapsOfKnown {
  readonly kinds: readonly WorldMap[];
  readonly used: readonly WorldMap[];
  readonly climate: readonly WorldMap[];
}

/** A number for each cell of a map of a whole globe. */
export type WorldMap = Uint8Array<ArrayBuffer>;

/** How many cells lie across the maps of each sort. A map has half as many rows. */
export type CellsAcross = { readonly [Sort in keyof MapsOfKnown]: number };

/** How many maps of each sort there are. */
export function mapsOf({ kinds, dates }: UsedGround): CellsAcross {
  return { kinds: 6, used: kinds.length * dates.length, climate: 6 };
}

/**
 * Lays the maps out as a page holds them, one after another. A map of a use is written as what it adds to the one of the
 * date before, counted on from 0 after 255, because fields stay where they are for a long time.
 */
export function mapsLaidOut(
  { dates }: UsedGround,
  { kinds, used, climate }: MapsOfKnown,
): readonly WorldMap[] {
  const steps = used.map((map, at) => {
    const before = at % dates.length === 0 ? undefined : used[at - 1];
    return before ? map.map((number, cell) => number - byteOf(before, cell)) : map;
  });
  return [...kinds, ...steps, ...climate];
}

/** Cuts what follows the words of a page into its maps. */
export function mapsLaidIn(
  words: UsedGround,
  across: CellsAcross,
  written: Uint8Array,
): Checked<MapsOfKnown> {
  const many = mapsOf(words);
  const needs = bytesOfMaps(words, across);
  if (written.length !== needs) {
    return { fault: `The maps on this page should take ${needs} bytes, and they take ${written.length}.` };
  }
  let from = 0;
  const [kinds, used, climate] = SORTS.map((sort) => {
    return Array.from({ length: many[sort] }, () => {
      const map = written.slice(from, from + cellsIn(across[sort]));
      from += map.length;
      return map;
    });
  }) as [WorldMap[], WorldMap[], WorldMap[]];
  for (const [at, map] of used.entries()) {
    const before = at % words.dates.length === 0 ? undefined : used[at - 1];
    if (!before) continue;
    for (const [cell, number] of before.entries()) map[cell] = byteOf(map, cell) + number;
  }
  return { value: { kinds, used, climate } };
}

const SORTS = ['kinds', 'used', 'climate'] as const;

function bytesOfMaps(words: UsedGround, across: CellsAcross): number {
  const many = mapsOf(words);
  return sum(SORTS.map((sort) => many[sort] * cellsIn(across[sort])));
}

export function cellsIn(across: number): number {
  return (across * across) / 2;
}

function byteOf(map: WorldMap, cell: number): number {
  return map[cell] as number;
}

/** What is known of the ground at a place on a date. */
export interface KnownHere {
  /** The kinds that lay there, from the one with the largest share down. The shares add up to 1. */
  readonly kinds: readonly ShareOfKind[];
  /** The same as it would be if nobody put any of the ground to a use. */
  readonly unused: readonly ShareOfKind[];
  readonly climate?: ClimateHere;
}

/** While the share of the ice changes by so much, a place goes over from one kind to the other. */
const OVER_IN = 0.12;
/** And so many steps go by while it goes over from the ground before to its own. */
const OVER_IN_STEPS = 8;

/**
 * What is known of the ground at a place on a date, at the longitude and the latitude that it has on the globe. Nothing is
 * where the maps show no dry land, and before the first date that they tell of. The answer goes over evenly from cell to
 * cell and from date to date. It is a share of each kind, and never says which spot has which.
 */
export function knownAt(known: KnownOnPage, on: ExactDate, place: Pair): KnownHere | undefined {
  if (compareDates(on, known.start.date) < 0) return undefined;
  const now = asOf(known, on);
  const shares = new Map<string, number>();
  const add = (kind: string, share: number) => {
    if (share > 0) shares.set(kind, (shares.get(kind) ?? 0) + share);
  };
  for (const [cell, share] of cellsRound(known.maps.kinds, place)) {
    for (const [mix, of] of mixesOf(known, now, cell)) {
      if (mix === undefined) add(known.underIce, share * of);
      else for (const { kind, share: part } of known.mixes[mix - 1] ?? []) add(kind, share * of * part);
    }
  }
  const all = sum(shares.values());
  if (all === 0) return undefined;
  const { kinds: used, notOn } = known.used;
  const unused = inOrder([...shares].map(([kind, share]) => ({ kind, share: share / all })));
  const uses = used.map((_, kind) => usedAt(known, now, kind, place));
  // Where the numbers of several uses come to more than the whole ground, each gives way by as much.
  const most = Math.max(1, sum(uses));
  const [left, open] = [1 - sum(uses) / most, [...shares].filter(([kind]) => !notOn.includes(kind))];
  const good = sum(open.map(([, share]) => share)) / all;
  for (const [kind, share] of shares) shares.set(kind, (share / all) * (notOn.includes(kind) ? 1 : left));
  for (const [at, kind] of used.entries()) add(kind, (good * (uses[at] as number)) / most);
  const kinds = inOrder([...shares].map(([kind, share]) => ({ kind, share })));
  const climate = climateIn(known, now, place);
  return { kinds, unused, ...(climate && { climate }) };
}

function inOrder(kinds: readonly ShareOfKind[]): readonly ShareOfKind[] {
  return kinds.filter(({ share }) => share > 0).sort((a, b) => b.share - a.share);
}

/** How much of the ground was put to each use in a stretch between two dates that the maps of the uses tell of. */
export interface UsedBetween {
  readonly from: ExactDate;
  /** After the last of the dates all stays as it was on that. Then this is the same date. */
  readonly to: ExactDate;
  /** So many cells of such a map lie across it. */
  readonly across: number;
  /**
   * The share of the ground in a cell that was put to a use at the start of the stretch, and at its end. What is barren does
   * not count for ground here. The columns go round the globe, so one may be told a round further on.
   */
  shareIn(kind: string, column: number, row: number): readonly [atStart: number, atEnd: number];
}

/** The stretch between two dates of the uses that a date lies in. Before the first of them nobody used any. */
export function usedBetween(
  { used: { kinds, dates }, maps }: KnownOnPage,
  on: ExactDate,
): UsedBetween | undefined {
  const last = dates.findLastIndex(({ date }) => compareDates(date, on) <= 0);
  const [from, to] = [dates[last], dates[last + 1] ?? dates[last]];
  if (!from || !to) return undefined;
  const across = acrossOf(maps.used);
  const mapsAt = [last, Math.min(last + 1, dates.length - 1)];
  return {
    from: from.date,
    to: to.date,
    across,
    shareIn(kind, column, row) {
      const cell = row * across + (((column % across) + across) % across);
      const which = kinds.indexOf(kind);
      const shares = mapsAt.map((at) => {
        const map = which < 0 ? undefined : maps.used[which * dates.length + at];
        return map ? shareUsed(byteOf(map, cell)) : 0;
      });
      return shares as unknown as readonly [number, number];
    },
  };
}

function acrossOf([map]: readonly WorldMap[]): number {
  return Math.sqrt(2 * (map?.length ?? 0));
}

/** While ground goes over from what lay there before, a date is told after so many steps of that. */
const STEPS_TOGETHER = 20;

/** The dates between which it is told how the ground goes over from one state to the next, in order. */
export function datesOfKnown({ start, ice, before, used, maps }: KnownOnPage): readonly ExactDate[] {
  const last = (maps.kinds[2] as WorldMap).reduce((most, until) => Math.max(most, until), 0);
  const steps: ExactDate[] = [];
  for (let step = 0; step < last + OVER_IN_STEPS + STEPS_TOGETHER; step += STEPS_TOGETHER) {
    steps.push(addSpan(before.start.date, spanOf(toNanoseconds(before.step) * BigInt(step))));
  }
  const all = [start, ...ice.flatMap(({ date }) => date ?? []), ...used.dates].map(({ date }) => date);
  return [...all, ...steps].sort(compareDates);
}

/** What a date says all over the globe. */
interface AsOf {
  /** How much ice lies on the land. */
  readonly ice: number;
  /** How many steps have gone by since the start of the ground before. */
  readonly steps: number;
  /** The last date of the uses that has come, and how much of the time to the next one is gone. */
  readonly last: number;
  readonly gone: number;
}

function asOf({ ice, before, used: { dates } }: WordsOfKnown, on: ExactDate): AsOf {
  const last = dates.findLastIndex(({ date }) => compareDates(date, on) <= 0);
  const [from, to] = [dates[last], dates[last + 1]];
  return {
    ice: iceOn(ice, on),
    steps: secondsBetween(before.start.date, on) / inSeconds(before.step),
    last,
    gone: from && to ? shareGone(from.date, to.date, on) : 0,
  };
}

function iceOn(ice: readonly ShareByDate[], on: ExactDate): number {
  const next = ice.findIndex(({ date }) => date !== undefined && compareDates(date.date, on) > 0);
  const [from, to] = [ice[next < 0 ? ice.length - 1 : Math.max(0, next - 1)] as ShareByDate, ice[next]];
  if (!from.date || !to?.date || from === to) return from.share;
  return from.share + shareGone(from.date.date, to.date.date, on) * (to.share - from.share);
}

/** What lies in a cell: places in the list of mixes, each with its share. Without a place it is the ice. */
function mixesOf({ maps, before }: KnownOnPage, { ice, steps }: AsOf, cell: number) {
  const at = (map: number) => byteOf(maps.kinds[map] as WorldMap, cell);
  const [own, old, until, cold] = [at(0), at(1), at(2), at(3)];
  const [inCold, underIce] = [reachedBy(ice, at(4)), reachedBy(ice, at(5))];
  const open = (1 - underIce) * (1 - inCold);
  const wasOld =
    old === 0 ? 0 : evenly((until - steps) / OVER_IN_STEPS) * evenly((before.ice - ice) / OVER_IN);
  // 0 says that a place is no dry land then, so nothing of it is told.
  const told = (mix: number, share: number) => [mix, mix === 0 ? 0 : share] as const;
  return [
    [undefined, underIce],
    told(cold, (1 - underIce) * inCold),
    told(old, open * wasOld),
    told(own, open * (1 - wasOld)),
  ] as const;
}

/** How far a place has gone over to what it is from so much ice on, which a number of a map tells. */
function reachedBy(ice: number, number: number): number {
  if (number === NEVER) return 0;
  return number === 0 ? 1 : evenly((ice - number / ALL_ICE) / OVER_IN);
}

/** From 0 up to 1 while something goes from half under nothing to half over it, with no bend at either end. */
function evenly(over: number): number {
  const at = Math.min(1, Math.max(0, over + 0.5));
  return at * at * (3 - 2 * at);
}

/** The share of the ground that is put to a use, where it is not barren. */
function usedAt(
  { used: { dates }, maps }: KnownOnPage,
  { last, gone }: AsOf,
  kind: number,
  place: Pair,
): number {
  if (last < 0) return 0;
  const byDate = maps.used.slice(kind * dates.length, (kind + 1) * dates.length);
  const [from, to] = [byDate[last] as WorldMap, byDate[last + 1]];
  let share = 0;
  for (const [cell, part] of cellsRound(byDate, place)) {
    const here = shareUsed(byteOf(from, cell));
    share += part * (here + (to ? gone * (shareUsed(byteOf(to, cell)) - here) : 0));
  }
  return share;
}

function shareUsed(number: number): number {
  return (number * number) / (ALL_USED * ALL_USED);
}

/** The climate goes from that with little ice to that in the cold as evenly as the ice comes. */
function climateIn({ maps: { climate } }: KnownOnPage, { ice }: AsOf, place: Pair): ClimateHere | undefined {
  const cells = cellsRound(climate, place).filter(([cell]) => byteOf(climate[0] as WorldMap, cell) > 0);
  const all = sum(cells.map(([, share]) => share));
  if (all === 0) return undefined;
  const at = (which: number, told: (number: number) => number) => {
    const map = (at: number) => {
      return sum(cells.map(([cell, share]) => share * told(byteOf(climate[at] as WorldMap, cell)))) / all;
    };
    return map(2 * which) + ice * (map(2 * which + 1) - map(2 * which));
  };
  const degrees = (number: number) => number - DEGREES_MORE;
  const [coldest, warmest] = [at(0, degrees), at(1, degrees)];
  const rain = at(2, (number) => (number * number) / PARTS_OF_RAIN);
  return { coldest: Math.min(coldest, warmest), warmest, rain: Math.max(0, rain) };
}

/**
 * The four cells of a map whose middles lie round a place, each with its share of the place. The rows go round the globe.
 * Over the middles of the first row, and under those of the last, only that row counts.
 */
function cellsRound(
  [map]: readonly WorldMap[],
  [longitude, latitude]: Pair,
): [cell: number, share: number][] {
  const across = acrossOf(map ? [map] : []);
  const down = across / 2;
  const column = ((longitude + 180) / 360) * across - 0.5;
  const row = Math.min(down - 1, Math.max(0, ((90 - latitude) / 180) * down - 0.5));
  const [left, top] = [Math.floor(column), Math.min(down - 2, Math.floor(row))];
  const [right, low] = [column - left, row - top];
  const cell = (row: number, column: number) => row * across + (((column % across) + across) % across);
  return [
    [cell(top, left), (1 - low) * (1 - right)],
    [cell(top, left + 1), (1 - low) * right],
    [cell(top + 1, left), low * (1 - right)],
    [cell(top + 1, left + 1), low * right],
  ];
}

function sum(numbers: Iterable<number>): number {
  let sum = 0;
  for (const number of numbers) sum += number;
  return sum;
}
